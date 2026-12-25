// Consolak online: the website (site/), and the server that brings two players together: presence, friends, matchmaking,
// rooms, and the WebRTC setup. Gameplay never passes through this process: the phones play over a direct WebRTC line.
//
// Run:  npm run server   (or: cargo run --manifest-path server/Cargo.toml)
// Env:  ONLINE_ADDR (default 0.0.0.0:8787), or PORT (set in the container) for that port on every address
// On Vercel it runs as a container (Dockerfile). Everything is in the memory of one instance, and gone when it stops.
//
// HTTP: /  the website · /health and /api/health  {ok, players, searching, rooms, instance, started, uptime} · /api/players
//
// WebSocket /ws protocol (JSON):
//   client -> server: {t:'hello', name, key?, friends?, lobby?}
//   server -> client: {t:'welcome', id, code, started}
//   client -> server: {t:'find', on, game, skip:[id]}   match me with anyone who searches for the same game, except those
//   server -> both:   {t:'match', room, peer:{id,name}, first}   first: makes the WebRTC offer and runs the match
//   client -> server: {t:'look', on, game}        Football's list: who has it open. Everyone else is only present
//   server -> list:   {t:'players', players:[{id, name, game}]}
//   client -> server: {t:'name', name}
//   client -> server: {t:'friends', friends:[code]}
//   client -> server: {t:'busy', on}              in a match, or somewhere an invitation can't be shown
//   server -> client: {t:'friends', friends:[{code, id, name, busy}], requests:[{code, name}]}
//   client -> server: {t:'invite', to, game}      -> target: {t:'invite', from:{id,name}, game}
//   client -> server: {t:'invite-reply', to, accept, busy} -> target: {t:'invite-reply', from:{id,name}, accept, busy}
//   client -> server: {t:'invite-cancel', to, failed} -> target: {t:'invite-cancel', from:{id,name}, failed}
//                     also leaves the room. failed: the two phones could not reach each other directly
//   client -> server: {t:'signal', to, data}      -> target: {t:'signal', from, data}
//   client -> server: {t:'ping', ts}              -> sender: {t:'pong', ts}
//   server -> client: {t:'error', reason}
//
// Rooms: a match of the search puts its two players in a room. It lets them send each other the WebRTC setup, and ends when
// one of them leaves: normally because the direct line is open and both closed their connection to this server.
//
// Copies: the host may run more than one copy of this server, for example a new one while the old one still has connections.
// Players on two copies can't find each other. So an app compares the 'started' of its copy with /api/health now and then
// and moves to the newer one, and no connection lives longer than MAX_AGE: Vercel cuts one off after 300 s, and starts a
// new copy after it did.
//
// Friends: every app keeps a secret key. Its friend code is a hash of that key, so knowing a code is not enough to
// pose as its owner. Two players are friends when each has the other's code in the list. The server keeps no lists:
// they arrive with 'hello'. Who has your code but is not in your list yet, comes as a request.

use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Mutex};
use std::time::{Instant, SystemTime, UNIX_EPOCH};

use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::extract::State;
use axum::http::{header, StatusCode};
use axum::response::{Html, IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use tokio::sync::mpsc;
use tokio::time::{interval, timeout, Duration};

#[derive(Clone)]
struct AppState {
    inner: Arc<Mutex<Lobby>>,
    /// Two different names in /health: the host runs more than one copy, and their players don't see each other
    instance: String,
    /// Unix time in ms: which of two copies is the newer one
    started: u64,
    since: Instant,
}

impl Default for AppState {
    fn default() -> Self {
        let now = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default();
        Self {
            inner: Arc::new(Mutex::new(Lobby::default())),
            instance: format!("{:08x}", now.as_nanos() as u32),
            started: now.as_millis() as u64,
            since: Instant::now(),
        }
    }
}

#[derive(Default)]
struct Lobby {
    next_id: u64,
    players: HashMap<u64, Player>,
    next_room: u64,
    rooms: HashMap<u64, [u64; 2]>,
    next_turn: u64,
}

/// Searching for anyone who wants this game
#[derive(Clone)]
struct Search {
    game: String,
    skip: HashSet<u64>,
    /// Who searches longest is matched first
    turn: u64,
}

#[derive(Clone)]
struct Player {
    name: String,
    joined: bool,
    /// In the list of players who look for a match
    lobby: bool,
    game: Option<String>,
    /// Friend code, empty for an app without a key
    code: String,
    friends: HashSet<String>,
    busy: bool,
    search: Option<Search>,
    room: Option<u64>,
    tx: mpsc::Sender<String>,
}

const MAX_FRIENDS: usize = 200;
/// Vercel allows 1024 open files for one instance
const MAX_PLAYERS: usize = 900;
const MAX_AGE: Duration = Duration::from_secs(280);

/// 12 characters (60 bits) without the ones people mix up (I, L, O, U)
fn friend_code(key: &str) -> String {
    const ALPHABET: &[u8; 32] = b"0123456789ABCDEFGHJKMNPQRSTVWXYZ";
    Sha256::digest(key.as_bytes())
        .iter()
        .take(12)
        .map(|b| ALPHABET[(b & 31) as usize] as char)
        .collect()
}

fn parse_codes(value: Option<&Value>) -> HashSet<String> {
    value
        .and_then(|v| v.as_array())
        .map(|list| {
            list.iter()
                .filter_map(|v| v.as_str())
                .filter(|c| c.len() == 12 && c.bytes().all(|b| b.is_ascii_alphanumeric()))
                .take(MAX_FRIENDS)
                .map(str::to_string)
                .collect()
        })
        .unwrap_or_default()
}

fn parse_game(value: Option<&Value>) -> Option<String> {
    value
        .and_then(|v| v.as_str())
        .filter(|g| !g.is_empty() && g.len() <= 24)
        .map(str::to_string)
}

fn sanitize_name(raw: Option<&str>, id: u64) -> String {
    let cleaned: String = raw
        .unwrap_or("")
        .chars()
        .filter(|c| !c.is_control())
        .collect::<String>()
        .trim()
        .chars()
        .take(20)
        .collect();
    if cleaned.is_empty() {
        format!("Player {id}")
    } else {
        cleaned
    }
}

fn parse_target(value: Option<&Value>) -> Option<u64> {
    match value? {
        Value::Number(n) => n.as_u64(),
        Value::String(s) => s.parse().ok(),
        _ => None,
    }
}

fn player_list(lobby: &Lobby) -> Vec<Value> {
    let mut list: Vec<(u64, &Player)> = lobby
        .players
        .iter()
        .filter(|(_, p)| p.joined && p.lobby)
        .map(|(id, p)| (*id, p))
        .collect();
    list.sort_by_key(|(id, _)| *id);
    list.into_iter()
        .map(|(id, p)| json!({ "id": id, "name": p.name, "game": p.game }))
        .collect()
}

fn broadcast_players(lobby: &Lobby) {
    let payload = json!({ "t": "players", "players": player_list(lobby) }).to_string();
    for player in lobby.players.values().filter(|p| p.joined && p.lobby) {
        let _ = player.tx.try_send(payload.clone());
    }
}

fn are_friends(a: &Player, b: &Player) -> bool {
    a.friends.contains(&b.code) && b.friends.contains(&a.code)
}

fn friends_message(lobby: &Lobby, me: &Player) -> Value {
    let mut friends = Vec::new();
    let mut requests = Vec::new();
    for (id, p) in &lobby.players {
        if !p.joined || p.code.is_empty() || p.code == me.code || !p.friends.contains(&me.code) {
            continue;
        }
        if me.friends.contains(&p.code) {
            friends.push(json!({ "code": p.code, "id": id, "name": p.name, "busy": p.busy }));
        } else if requests.len() < 20 {
            requests.push(json!({ "code": p.code, "name": p.name }));
        }
    }
    json!({ "t": "friends", "friends": friends, "requests": requests })
}

/// Something about this player changed (or it left): tell it and everyone it has to do with.
/// before: the codes that were in its list until now
fn tell_friends(lobby: &Lobby, me: &Player, before: &HashSet<String>) {
    if me.code.is_empty() {
        return;
    }
    for p in lobby.players.values().filter(|p| p.joined && !p.code.is_empty()) {
        if p.code == me.code
            || p.friends.contains(&me.code)
            || me.friends.contains(&p.code)
            || before.contains(&p.code)
        {
            let _ = p.tx.try_send(friends_message(lobby, p).to_string());
        }
    }
}

fn close_room(lobby: &mut Lobby, room: Option<u64>) {
    for id in room.and_then(|r| lobby.rooms.remove(&r)).into_iter().flatten() {
        if let Some(p) = lobby.players.get_mut(&id) {
            p.room = None;
        }
    }
}

fn remove_player(lobby: &mut Lobby, id: u64) -> Option<Player> {
    let player = lobby.players.remove(&id)?;
    close_room(lobby, player.room);
    Some(player)
}

/// Puts this player in a room with the one who has searched longest for the same game
fn find_match(lobby: &mut Lobby, id: u64) {
    let Some(mine) = lobby.players.get(&id).and_then(|p| p.search.clone()) else {
        return;
    };
    let other = lobby
        .players
        .iter()
        .filter(|(other, _)| **other != id && !mine.skip.contains(other))
        .filter_map(|(other, p)| p.search.as_ref().map(|s| (*other, s)))
        .filter(|(_, s)| s.game == mine.game && !s.skip.contains(&id))
        .min_by_key(|(_, s)| s.turn)
        .map(|(other, _)| other);
    let Some(other) = other else { return };
    lobby.next_room += 1;
    let room = lobby.next_room;
    lobby.rooms.insert(room, [other, id]);
    for (me, peer, first) in [(other, id, true), (id, other, false)] {
        let name = lobby.players[&peer].name.clone();
        if let Some(p) = lobby.players.get_mut(&me) {
            p.search = None;
            p.room = Some(room);
        }
        send_player(
            lobby,
            me,
            json!({ "t": "match", "room": room, "peer": { "id": peer, "name": name }, "first": first }),
        );
    }
}

/// Strangers can't send each other anything: only a room, a friendship or Football's list connects two players
fn may_talk(lobby: &Lobby, a: u64, b: u64) -> bool {
    match (lobby.players.get(&a), lobby.players.get(&b)) {
        (Some(a), Some(b)) => {
            (a.room.is_some() && a.room == b.room) || (a.lobby && b.lobby) || are_friends(a, b)
        }
        _ => false,
    }
}

fn send_player(lobby: &Lobby, to: u64, value: Value) -> bool {
    if let Some(player) = lobby.players.get(&to).filter(|p| p.joined) {
        player.tx.try_send(value.to_string()).is_ok()
    } else {
        false
    }
}

fn send_error(lobby: &Lobby, to: u64, reason: &str) {
    if let Some(player) = lobby.players.get(&to) {
        let _ = player
            .tx
            .try_send(json!({ "t": "error", "reason": reason }).to_string());
    }
}

fn handle_text(state: &AppState, id: u64, text: &str) {
    let Ok(msg) = serde_json::from_str::<Value>(text) else {
        return;
    };
    let Some(kind) = msg.get("t").and_then(|v| v.as_str()).map(str::to_string) else {
        return;
    };

    let mut lobby = state.inner.lock().unwrap();
    let (joined, my_name) = match lobby.players.get(&id) {
        Some(p) => (p.joined, p.name.clone()),
        None => return,
    };

    if kind == "hello" {
        let name = sanitize_name(msg.get("name").and_then(|v| v.as_str()), id);
        let code = msg
            .get("key")
            .and_then(|v| v.as_str())
            .filter(|k| (16..=128).contains(&k.len()))
            .map(friend_code)
            .unwrap_or_default();
        // The same app again, before its old connection was missed: the new one counts
        if !code.is_empty() {
            let old: Vec<u64> = lobby
                .players
                .iter()
                .filter(|(other, p)| **other != id && p.code == code)
                .map(|(other, _)| *other)
                .collect();
            for other in old {
                remove_player(&mut lobby, other);
            }
        }
        if let Some(me) = lobby.players.get_mut(&id) {
            me.joined = true;
            me.name = name;
            me.code = code;
            me.friends = parse_codes(msg.get("friends"));
            me.lobby = msg.get("lobby").and_then(|v| v.as_bool()).unwrap_or(true);
            let me = me.clone();
            let _ = me
                .tx
                .try_send(json!({ "t": "welcome", "id": id, "code": me.code, "started": state.started }).to_string());
            tell_friends(&lobby, &me, &HashSet::new());
        }
        broadcast_players(&lobby);
        return;
    }

    if !joined {
        return;
    }

    match kind.as_str() {
        "name" => {
            let name = sanitize_name(msg.get("name").and_then(|v| v.as_str()), id);
            if let Some(me) = lobby.players.get_mut(&id) {
                me.name = name;
                let me = me.clone();
                tell_friends(&lobby, &me, &HashSet::new());
            }
            broadcast_players(&lobby);
        }
        "look" => {
            if let Some(me) = lobby.players.get_mut(&id) {
                me.lobby = msg.get("on").and_then(|v| v.as_bool()).unwrap_or(false);
                me.game = parse_game(msg.get("game")).filter(|_| me.lobby);
            }
            broadcast_players(&lobby);
        }
        "find" => {
            let game = parse_game(msg.get("game"))
                .filter(|_| msg.get("on").and_then(|v| v.as_bool()).unwrap_or(false));
            let skip = msg
                .get("skip")
                .and_then(|v| v.as_array())
                .map(|list| list.iter().take(50).filter_map(|v| v.as_u64()).collect())
                .unwrap_or_default();
            let room = lobby.players.get(&id).and_then(|p| p.room);
            close_room(&mut lobby, room);
            lobby.next_turn += 1;
            let turn = lobby.next_turn;
            if let Some(me) = lobby.players.get_mut(&id) {
                // A new list of whom to skip does not lose the place in the queue
                let turn = me.search.as_ref().map_or(turn, |s| s.turn);
                me.search = game.map(|game| Search { game, skip, turn });
            }
            find_match(&mut lobby, id);
        }
        "friends" => {
            if let Some(me) = lobby.players.get_mut(&id) {
                let before = std::mem::replace(&mut me.friends, parse_codes(msg.get("friends")));
                let me = me.clone();
                tell_friends(&lobby, &me, &before);
            }
        }
        "busy" => {
            let on = msg.get("on").and_then(|v| v.as_bool()).unwrap_or(false);
            if let Some(me) = lobby.players.get_mut(&id).filter(|me| me.busy != on) {
                me.busy = on;
                let me = me.clone();
                tell_friends(&lobby, &me, &HashSet::new());
            }
        }
        "ping" => {
            let ts = msg.get("ts").cloned().unwrap_or(Value::Null);
            if let Some(me) = lobby.players.get(&id) {
                let _ = me.tx.try_send(json!({ "t": "pong", "ts": ts }).to_string());
            }
        }
        "invite" => {
            let Some(to) = parse_target(msg.get("to")) else {
                return;
            };
            let payload = json!({
                "t": "invite",
                "from": { "id": id, "name": my_name },
                "game": parse_game(msg.get("game")),
            });
            if !may_talk(&lobby, id, to) || !send_player(&lobby, to, payload) {
                send_error(&lobby, id, "offline");
            }
        }
        "invite-reply" => {
            let Some(to) = parse_target(msg.get("to")) else {
                return;
            };
            let accept = msg.get("accept").and_then(|v| v.as_bool()).unwrap_or(false);
            let payload = json!({
                "t": "invite-reply",
                "from": { "id": id, "name": my_name },
                "accept": accept,
                "busy": msg.get("busy").and_then(|v| v.as_bool()).unwrap_or(false),
            });
            if !may_talk(&lobby, id, to) || !send_player(&lobby, to, payload) {
                send_error(&lobby, id, "offline");
            }
        }
        "invite-cancel" => {
            let Some(to) = parse_target(msg.get("to")) else {
                return;
            };
            let payload = json!({
                "t": "invite-cancel",
                "from": { "id": id, "name": my_name },
                "failed": msg.get("failed").and_then(|v| v.as_bool()).unwrap_or(false),
            });
            if may_talk(&lobby, id, to) {
                let _ = send_player(&lobby, to, payload);
            }
            let room = lobby.players.get(&id).and_then(|p| p.room);
            if room.is_some_and(|r| lobby.rooms.get(&r).is_some_and(|two| two.contains(&to))) {
                close_room(&mut lobby, room);
            }
        }
        "signal" => {
            let Some(to) = parse_target(msg.get("to")) else {
                return;
            };
            let Some(data) = msg.get("data") else { return };
            let payload = json!({ "t": "signal", "from": id, "data": data });
            if !may_talk(&lobby, id, to) || !send_player(&lobby, to, payload) {
                send_error(&lobby, id, "offline");
            }
        }
        _ => {}
    }
}

async fn ws_handler(ws: WebSocketUpgrade, State(state): State<AppState>) -> Response {
    if state.inner.lock().unwrap().players.len() >= MAX_PLAYERS {
        return (StatusCode::SERVICE_UNAVAILABLE, "full").into_response();
    }
    ws.max_message_size(32768)
        .max_frame_size(32768)
        .on_upgrade(move |socket| handle_socket(socket, state))
}

async fn handle_socket(mut socket: WebSocket, state: AppState) {
    let (tx, mut rx) = mpsc::channel::<String>(128);

    let id = {
        let mut lobby = state.inner.lock().unwrap();
        lobby.next_id += 1;
        let id = lobby.next_id;
        lobby.players.insert(
            id,
            Player {
                name: String::new(),
                joined: false,
                lobby: false,
                game: None,
                code: String::new(),
                friends: HashSet::new(),
                busy: false,
                search: None,
                room: None,
                tx,
            },
        );
        id
    };

    // Detect sleeping or disconnected devices even if TCP never delivers a close.
    let mut heartbeat = interval(Duration::from_secs(15));
    let mut alive = true;
    let end = tokio::time::sleep(MAX_AGE);
    tokio::pin!(end);
    loop {
        let outbound = tokio::select! {
            msg = socket.recv() => {
                match msg {
                    Some(Ok(Message::Text(text))) => handle_text(&state, id, text.as_str()),
                    Some(Ok(Message::Pong(_))) => alive = true,
                    Some(Ok(Message::Close(_))) | None | Some(Err(_)) => break,
                    _ => {}
                }
                continue;
            }
            text = rx.recv() => match text {
                Some(text) => Message::Text(text.into()),
                None => break, // replaced by a newer connection of the same app
            },
            _ = &mut end => {
                let _ = timeout(Duration::from_secs(5), socket.send(Message::Close(None))).await;
                break;
            }
            _ = heartbeat.tick() => {
                if !alive { break; }
                alive = false;
                Message::Ping(Default::default())
            }
        };
        if !matches!(
            timeout(Duration::from_secs(5), socket.send(outbound)).await,
            Ok(Ok(()))
        ) {
            break;
        }
    }
    let mut lobby = state.inner.lock().unwrap();
    if let Some(me) = remove_player(&mut lobby, id).filter(|p| p.joined) {
        tell_friends(&lobby, &me, &HashSet::new());
        if me.lobby {
            broadcast_players(&lobby);
        }
    }
}

async fn root() -> Html<&'static str> {
    Html(include_str!("../site/index.html"))
}

async fn health(State(state): State<AppState>) -> impl IntoResponse {
    let payload = {
        let lobby = state.inner.lock().unwrap();
        json!({
            "ok": true,
            "service": "consolak-online",
            "version": env!("CARGO_PKG_VERSION"),
            "players": lobby.players.values().filter(|p| p.joined).count(),
            "searching": lobby.players.values().filter(|p| p.search.is_some()).count(),
            "rooms": lobby.rooms.len(),
            "instance": state.instance,
            "started": state.started,
            "uptime": state.since.elapsed().as_secs(),
        })
    };
    (
        [
            (header::ACCESS_CONTROL_ALLOW_ORIGIN, "*"),
            (header::CACHE_CONTROL, "no-store"),
        ],
        Json(payload),
    )
}

async fn api_players(State(state): State<AppState>) -> impl IntoResponse {
    let payload = {
        let lobby = state.inner.lock().unwrap();
        json!({ "players": player_list(&lobby) })
    };
    ([(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")], Json(payload))
}

#[tokio::main]
async fn main() {
    let addr = std::env::var("ONLINE_ADDR").unwrap_or_else(|_| {
        let port = std::env::var("PORT").unwrap_or_else(|_| "8787".to_string());
        format!("0.0.0.0:{port}")
    });
    let state = AppState::default();
    let app = Router::new()
        .route("/", get(root))
        .route("/health", get(health))
        .route("/api/health", get(health))
        .route("/api/players", get(api_players))
        .route("/ws", get(ws_handler))
        .with_state(state);

    let listener = tokio::net::TcpListener::bind(&addr)
        .await
        .unwrap_or_else(|e| panic!("could not bind {addr}: {e}"));
    println!("Consolak online server listening on ws://{addr}/ws");
    tokio::select! {
        served = axum::serve(listener, app) => if let Err(e) = served { eprintln!("server error: {e}"); },
        _ = stopped() => {}
    }
}

/// The container is told to stop. The apps connect again by themselves, so there is nothing to finish
#[cfg(unix)]
async fn stopped() {
    use tokio::signal::unix::{signal, SignalKind};
    signal(SignalKind::terminate()).expect("SIGTERM").recv().await;
}
#[cfg(not(unix))]
async fn stopped() {
    std::future::pending::<()>().await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_are_trimmed_and_limited() {
        assert_eq!(sanitize_name(Some("  Ali \n"), 3), "Ali");
        assert_eq!(sanitize_name(Some("   "), 3), "Player 3");
        let long = "a".repeat(40);
        assert_eq!(sanitize_name(Some(&long), 1).chars().count(), 20);
    }

    #[test]
    fn target_ids_parse_numbers_and_strings() {
        assert_eq!(parse_target(Some(&json!(7))), Some(7));
        assert_eq!(parse_target(Some(&json!("7"))), Some(7));
        assert_eq!(parse_target(Some(&json!(null))), None);
        assert_eq!(parse_target(None), None);
    }

    type Inbox = mpsc::Receiver<String>;

    fn connect(state: &AppState, id: u64, hello: Value) -> Inbox {
        let (tx, rx) = mpsc::channel(64);
        state.inner.lock().unwrap().players.insert(
            id,
            Player {
                name: String::new(),
                joined: false,
                lobby: false,
                game: None,
                code: String::new(),
                friends: HashSet::new(),
                busy: false,
                search: None,
                room: None,
                tx,
            },
        );
        handle_text(state, id, &hello.to_string());
        rx
    }

    /// The last message of this kind, and nothing left in the inbox
    fn last(rx: &mut Inbox, kind: &str) -> Option<Value> {
        let mut found = None;
        while let Ok(text) = rx.try_recv() {
            let m: Value = serde_json::from_str(&text).unwrap();
            if m["t"] == kind {
                found = Some(m);
            }
        }
        found
    }

    const ALI: &str = "ali-secret-key-0001";
    const SARA: &str = "sara-secret-key-0002";

    #[test]
    fn codes_are_stable_and_do_not_show_the_key() {
        let code = friend_code(ALI);
        assert_eq!(code.len(), 12);
        assert_eq!(code, friend_code(ALI));
        assert_ne!(code, friend_code(SARA));
        assert_eq!(parse_codes(Some(&json!([code, "short", 5]))).len(), 1);
    }

    #[test]
    fn friends_see_each_other_only_when_both_agreed() {
        let state = AppState::default();
        let (ali, sara) = (friend_code(ALI), friend_code(SARA));
        let mut a = connect(&state, 1, json!({"t":"hello","name":"Ali","key":ALI,"friends":[sara],"lobby":false}));
        let mut b = connect(&state, 2, json!({"t":"hello","name":"Sara","key":SARA,"lobby":false}));
        assert_eq!(last(&mut a, "friends").unwrap()["friends"], json!([]), "not before she agrees");
        assert_eq!(last(&mut b, "friends").unwrap()["requests"], json!([{"code":ali,"name":"Ali"}]));
        handle_text(&state, 1, &json!({"t":"invite","to":2}).to_string());
        assert!(last(&mut b, "invite").is_none(), "a stranger can't ask for a match");

        handle_text(&state, 2, &json!({"t":"friends","friends":[ali]}).to_string());
        let seen = last(&mut a, "friends").unwrap();
        assert_eq!(seen["friends"], json!([{"code":sara,"id":2,"name":"Sara","busy":false}]));
        assert_eq!(last(&mut b, "friends").unwrap()["requests"], json!([]));
        handle_text(&state, 1, &json!({"t":"invite","to":2,"game":"duel@1"}).to_string());
        assert_eq!(last(&mut b, "invite").unwrap()["game"], "duel@1");

        handle_text(&state, 2, &json!({"t":"busy","on":true}).to_string());
        assert_eq!(last(&mut a, "friends").unwrap()["friends"][0]["busy"], true);
        handle_text(&state, 2, &json!({"t":"friends","friends":[]}).to_string());
        assert_eq!(last(&mut a, "friends").unwrap()["friends"], json!([]), "removed again");
    }

    #[test]
    fn only_who_looks_for_a_match_is_in_the_list() {
        let state = AppState::default();
        let mut a = connect(&state, 1, json!({"t":"hello","name":"Ali","lobby":false}));
        let mut b = connect(&state, 2, json!({"t":"hello","name":"Sara"}));
        assert!(last(&mut a, "players").is_none());
        assert_eq!(last(&mut b, "players").unwrap()["players"].as_array().unwrap().len(), 1);
        handle_text(&state, 1, &json!({"t":"look","on":true,"game":"duel@1"}).to_string());
        assert_eq!(last(&mut b, "players").unwrap()["players"][0], json!({"id":1,"name":"Ali","game":"duel@1"}));
        handle_text(&state, 1, &json!({"t":"look","on":false}).to_string());
        assert_eq!(last(&mut b, "players").unwrap()["players"].as_array().unwrap().len(), 1);
    }

    fn find(state: &AppState, id: u64, game: &str, skip: Value) {
        handle_text(state, id, &json!({"t":"find","on":true,"game":game,"skip":skip}).to_string());
    }

    #[test]
    fn the_search_puts_two_players_in_a_room() {
        let state = AppState::default();
        let mut inbox: Vec<Inbox> = (1..=4)
            .map(|id| connect(&state, id, json!({"t":"hello","name":format!("P{id}"),"lobby":false})))
            .collect();
        let signal = json!({"t":"signal","to":2,"data":{"x":1}}).to_string();
        handle_text(&state, 1, &signal);
        assert!(last(&mut inbox[1], "signal").is_none(), "strangers can't reach each other");

        find(&state, 4, "duel@2", json!([]));
        find(&state, 1, "duel@1", json!([]));
        assert!(last(&mut inbox[0], "match").is_none(), "another version of the game");
        find(&state, 2, "duel@1", json!([]));
        find(&state, 3, "duel@1", json!([]));
        assert_eq!(last(&mut inbox[0], "match").unwrap(), json!({"t":"match","room":1,"peer":{"id":2,"name":"P2"},"first":true}));
        assert_eq!(last(&mut inbox[1], "match").unwrap(), json!({"t":"match","room":1,"peer":{"id":1,"name":"P1"},"first":false}));
        assert!(last(&mut inbox[2], "match").is_none(), "the third goes on searching");
        handle_text(&state, 1, &signal);
        assert_eq!(last(&mut inbox[1], "signal").unwrap()["from"], 1);

        // No way between the two phones: they leave the room and don't get each other again
        handle_text(&state, 1, &json!({"t":"invite-cancel","to":2,"failed":true}).to_string());
        let told = last(&mut inbox[1], "invite-cancel").unwrap();
        assert_eq!((&told["from"]["id"], &told["failed"]), (&json!(1), &json!(true)));
        assert!(state.inner.lock().unwrap().rooms.is_empty());
        find(&state, 2, "duel@1", json!([1, 3]));
        find(&state, 1, "duel@1", json!([]));
        assert_eq!(last(&mut inbox[0], "match").unwrap()["peer"]["id"], 3);
        assert!(last(&mut inbox[1], "match").is_none());

        remove_player(&mut state.inner.lock().unwrap(), 3);
        let lobby = state.inner.lock().unwrap();
        assert!(lobby.rooms.is_empty() && lobby.players[&1].room.is_none(), "a room ends with its first player");
    }

    #[test]
    fn a_stopped_search_finds_nobody() {
        let state = AppState::default();
        let mut a = connect(&state, 1, json!({"t":"hello","lobby":false}));
        let _b = connect(&state, 2, json!({"t":"hello","lobby":false}));
        find(&state, 1, "duel@1", json!([]));
        handle_text(&state, 1, &json!({"t":"find","on":false}).to_string());
        find(&state, 2, "duel@1", json!([]));
        assert!(last(&mut a, "match").is_none());
    }

    #[test]
    fn the_same_app_again_replaces_its_old_connection() {
        let state = AppState::default();
        let mut old = connect(&state, 1, json!({"t":"hello","name":"Ali","key":ALI}));
        let _new = connect(&state, 2, json!({"t":"hello","name":"Ali","key":ALI}));
        while old.try_recv().is_ok() {}
        assert!(matches!(old.try_recv(), Err(mpsc::error::TryRecvError::Disconnected)));
        assert_eq!(state.inner.lock().unwrap().players.len(), 1);
    }
}
