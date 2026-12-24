// Consolak online lobby server: presence plus WebRTC signaling for online multiplayer.
// Gameplay never passes through this process: once two players accept an invite, their phones
// connect directly over a WebRTC data channel. The server only relays lobby and signaling JSON.
//
// Run:  npm run server   (or: cargo run --manifest-path server/Cargo.toml)
// Env:  ONLINE_ADDR (default 0.0.0.0:8787)
//
// WebSocket /ws protocol (JSON):
//   client -> server: {t:'hello', name, key?, friends?, lobby?}
//   server -> client: {t:'welcome', id, code}
//   client -> server: {t:'look', on, game}        who looks for a match is in the list below, everyone else is only present
//   server -> list:   {t:'players', players:[{id, name, game}]}
//   client -> server: {t:'name', name}
//   client -> server: {t:'friends', friends:[code]}
//   client -> server: {t:'busy', on}              in a match, or somewhere an invitation can't be shown
//   server -> client: {t:'friends', friends:[{code, id, name, busy}], requests:[{code, name}]}
//   client -> server: {t:'invite', to, game, auto} -> target: {t:'invite', from:{id,name}, game, auto}
//   client -> server: {t:'invite-reply', to, accept, busy} -> target: {t:'invite-reply', from:{id,name}, accept, busy}
//   client -> server: {t:'invite-cancel', to}     -> target: {t:'invite-cancel', from:{id,name}}
//   client -> server: {t:'signal', to, data}      -> target: {t:'signal', from, data}
//   client -> server: {t:'ping', ts}              -> sender: {t:'pong', ts}
//   server -> client: {t:'error', reason}
//
// Friends: every app keeps a secret key. Its friend code is a hash of that key, so knowing a code is not enough to
// pose as its owner. Two players are friends when each has the other's code in the list. The server keeps no lists:
// they arrive with 'hello'. Who has your code but is not in your list yet, comes as a request.

use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Mutex};

use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::extract::State;
use axum::http::header;
use axum::response::IntoResponse;
use axum::routing::get;
use axum::{Json, Router};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use tokio::sync::mpsc;
use tokio::time::{interval, timeout, Duration};

#[derive(Clone)]
struct AppState {
    inner: Arc<Mutex<Lobby>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            inner: Arc::new(Mutex::new(Lobby::default())),
        }
    }
}

#[derive(Default)]
struct Lobby {
    next_id: u64,
    players: HashMap<u64, Player>,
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
    tx: mpsc::Sender<String>,
}

const MAX_FRIENDS: usize = 200;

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
            lobby.players.retain(|other, p| *other == id || p.code != code);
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
                .try_send(json!({ "t": "welcome", "id": id, "code": me.code }).to_string());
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
            // Only friends and players who look for a match can be asked
            let allowed = match (lobby.players.get(&id), lobby.players.get(&to)) {
                (Some(a), Some(b)) => (a.lobby && b.lobby) || are_friends(a, b),
                _ => false,
            };
            let payload = json!({
                "t": "invite",
                "from": { "id": id, "name": my_name },
                "game": parse_game(msg.get("game")),
                "auto": msg.get("auto").and_then(|v| v.as_bool()).unwrap_or(false),
            });
            if !allowed || !send_player(&lobby, to, payload) {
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
            if !send_player(&lobby, to, payload) {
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
            });
            let _ = send_player(&lobby, to, payload);
        }
        "signal" => {
            let Some(to) = parse_target(msg.get("to")) else {
                return;
            };
            let Some(data) = msg.get("data") else { return };
            let payload = json!({ "t": "signal", "from": id, "data": data });
            if !send_player(&lobby, to, payload) {
                send_error(&lobby, id, "offline");
            }
        }
        _ => {}
    }
}

async fn ws_handler(ws: WebSocketUpgrade, State(state): State<AppState>) -> impl IntoResponse {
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
                tx,
            },
        );
        id
    };

    // Detect sleeping or disconnected devices even if TCP never delivers a close.
    let mut heartbeat = interval(Duration::from_secs(15));
    let mut alive = true;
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
    if let Some(me) = lobby.players.remove(&id).filter(|p| p.joined) {
        tell_friends(&lobby, &me, &HashSet::new());
        if me.lobby {
            broadcast_players(&lobby);
        }
    }
}

async fn root() -> &'static str {
    "Consolak online server"
}

async fn health(State(state): State<AppState>) -> impl IntoResponse {
    let count = {
        let lobby = state.inner.lock().unwrap();
        lobby.players.values().filter(|p| p.joined).count()
    };
    (
        [(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")],
        Json(json!({ "ok": true, "service": "consolak-online", "players": count })),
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
    let addr = std::env::var("ONLINE_ADDR").unwrap_or_else(|_| "0.0.0.0:8787".to_string());
    let state = AppState::default();
    let app = Router::new()
        .route("/", get(root))
        .route("/health", get(health))
        .route("/api/players", get(api_players))
        .route("/ws", get(ws_handler))
        .with_state(state);

    let listener = tokio::net::TcpListener::bind(&addr)
        .await
        .unwrap_or_else(|e| panic!("could not bind {addr}: {e}"));
    println!("Consolak online server listening on ws://{addr}/ws");
    if let Err(e) = axum::serve(listener, app).await {
        eprintln!("server error: {e}");
    }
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
