// Consolak online: the website (site/), and the server that brings two players together: presence, friends, matchmaking,
// rooms, and the WebRTC setup. Gameplay never passes through this process: the phones play over a direct WebRTC line.
//
// Run:  npm run server   (or: cargo run --manifest-path server/Cargo.toml)
// Env:  ONLINE_ADDR (default 0.0.0.0:8787), or PORT (set in the container) for that port on every address
// On Vercel it runs as a container (Dockerfile). Everything is in memory only. When Vercel runs
// several copies of it, they connect to each other and act as one (copies.rs).
//
// HTTP: /  the website · /download  the newest apps · /health and /api/health  {ok, players, searching, rooms, copies, instance, uptime} · /api/players
//
// WebSocket /ws protocol (JSON):
//   client -> server: {t:'hello', name, key?, friends?, lobby?}
//   server -> client: {t:'welcome', id, code}
//   client -> server: {t:'find', on, game, skip:[id]}   match me with anyone who searches for the same game, except those
//   server -> both:   {t:'match', peer:{id,name}, first}   first: makes the WebRTC offer and runs the match
//   client -> server: {t:'look', on, game}        Football's list: who has it open. Everyone else is only present
//   server -> list:   {t:'players', players:[{id, name, game}]}
//   client -> server: {t:'name', name}
//   server -> client: {t:'taken', name}           somebody else who is online already has this username
//   client -> server: {t:'call', name, game}      invite whoever has this username
//                     -> target: {t:'invite', from:{id,name}, game, call:true}   -> sender: {t:'called', name, id}   id null: nobody
//   server -> client: {t:'gone', id}              someone who invited us, whom we invited, or the opponent of a room left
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
// Usernames: there are no accounts yet. Who comes online with a name first has it until they leave (own_name), and only they
// are found by it. An invitation by username lets the two send each other messages (calls), as long as both stay online.
//
// Friends: every app keeps a secret key. Its friend code is a hash of that key, so knowing a code is not enough to
// pose as its owner. Two players are friends when each has the other's code in the list. The server keeps no lists:
// they arrive with 'hello'. Who has your code but is not in your list yet, comes as a request.

use std::collections::{HashMap, HashSet};
use std::hash::{BuildHasher, Hasher, RandomState};
use std::sync::atomic::{AtomicU64, Ordering};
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
use tokio::sync::{mpsc, Notify};
use tokio::time::{interval, timeout, Duration};

mod ads;
mod copies;

#[derive(Clone)]
struct AppState {
    inner: Arc<Mutex<Lobby>>,
    /// Someone here came, left or changed: the other copies should know (copies.rs)
    changed: Arc<Notify>,
    copies: Option<copies::Settings>,
    since: Instant,
}

impl Default for AppState {
    fn default() -> Self {
        // 20 bits: with the 32 of the counter an id still is a whole number in JavaScript
        let origin = (RandomState::new().build_hasher().finish() >> 44).max(1);
        Self {
            inner: Arc::new(Mutex::new(Lobby { origin, ..Lobby::default() })),
            changed: Arc::default(),
            copies: None,
            since: Instant::now(),
        }
    }
}

#[derive(Default)]
struct Lobby {
    next_id: u64,
    /// Also those who are connected to other copies (tx: None)
    players: HashMap<u64, Player>,
    /// Which search of a player already got an opponent
    matched: HashMap<u64, u64>,
    /// This copy. It is the upper part of the ids of its players
    origin: u64,
    number: AtomicU64,
    next_link: u64,
    links: HashMap<u64, copies::Link>,
    copies: HashMap<u64, copies::Copy>,
}

/// Searching for anyone who wants this game
#[derive(Clone)]
struct Search {
    game: String,
    skip: HashSet<u64>,
    /// Since when (Unix time in ms): who searches longest is matched first
    turn: u64,
}

#[derive(Clone)]
struct Player {
    name: String,
    /// Nobody who was online before has the same one
    own_name: bool,
    joined: bool,
    /// In the list of players who look for a match
    lobby: bool,
    game: Option<String>,
    /// Friend code, empty for an app without a key
    code: String,
    friends: HashSet<String>,
    busy: bool,
    search: Option<Search>,
    /// The opponent of the search
    room: Option<u64>,
    /// Who invited this player by username, or was invited by it. Only known to its own copy
    calls: HashSet<u64>,
    /// None: connected to another copy
    tx: Option<mpsc::Sender<String>>,
}

impl Player {
    fn new(tx: Option<mpsc::Sender<String>>) -> Self {
        Self {
            name: String::new(),
            own_name: true,
            joined: false,
            lobby: false,
            game: None,
            code: String::new(),
            friends: HashSet::new(),
            busy: false,
            search: None,
            room: None,
            calls: HashSet::new(),
            tx,
        }
    }
    fn post(&self, text: String) -> bool {
        self.tx.as_ref().is_some_and(|tx| tx.try_send(text).is_ok())
    }
}

const MAX_FRIENDS: usize = 200;
const MAX_CALLS: usize = 50;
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
        player.post(payload.clone());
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
    for p in lobby.players.values().filter(|p| p.joined && p.tx.is_some() && !p.code.is_empty()) {
        if p.code == me.code
            || p.friends.contains(&me.code)
            || me.friends.contains(&p.code)
            || before.contains(&p.code)
        {
            p.post(friends_message(lobby, p).to_string());
        }
    }
}

/// Who is found by this username
fn who_is(lobby: &Lobby, name: &str) -> Option<u64> {
    let name = name.trim().to_lowercase();
    lobby.players.iter().filter(|(_, p)| p.joined && p.own_name && p.name.to_lowercase() == name).map(|(id, _)| *id).min()
}

/// The player's name is new: is it free? It hears about it when not
fn claim_name(lobby: &mut Lobby, id: u64) {
    let Some(me) = lobby.players.get_mut(&id) else { return };
    me.own_name = false;
    let name = me.name.clone();
    let free = who_is(lobby, &name).is_none();
    if let Some(me) = lobby.players.get_mut(&id) {
        me.own_name = free;
        if !free {
            me.post(json!({ "t": "taken", "name": name }).to_string());
        }
    }
}

/// From now on this player may answer the other one
fn allow_call(lobby: &mut Lobby, id: u64, other: u64) {
    if let Some(me) = lobby.players.get_mut(&id) {
        if me.calls.len() >= MAX_CALLS && !me.calls.contains(&other) {
            let any = me.calls.iter().next().copied();
            any.map(|old| me.calls.remove(&old));
        }
        me.calls.insert(other);
    }
}

fn close_room(lobby: &mut Lobby, id: u64) {
    let peer = lobby.players.get_mut(&id).and_then(|p| p.room.take());
    if let Some(p) = peer.and_then(|peer| lobby.players.get_mut(&peer)).filter(|p| p.room == Some(id)) {
        p.room = None;
    }
}

fn remove_player(lobby: &mut Lobby, id: u64) -> Option<Player> {
    let player = lobby.players.remove(&id)?;
    for p in lobby.players.values_mut() {
        let room = p.room == Some(id);
        if room {
            p.room = None;
        }
        if p.calls.remove(&id) || room {
            p.post(json!({ "t": "gone", "id": id }).to_string());
        }
    }
    Some(player)
}

fn leave(lobby: &mut Lobby, id: u64) {
    if let Some(me) = remove_player(lobby, id).filter(|p| p.joined) {
        tell_friends(lobby, &me, &HashSet::new());
        if me.lobby {
            broadcast_players(lobby);
        }
    }
}

/// Puts those who search for the same game in rooms, who has waited longest first. Only one copy does it for all of them,
/// so nobody gets two opponents
fn find_matches(lobby: &mut Lobby) {
    if lobby.copies.keys().any(|other| *other < lobby.origin) {
        return;
    }
    let mut waiting: Vec<(u64, Search)> = lobby
        .players
        .iter()
        .filter_map(|(id, p)| Some((*id, p.search.clone()?)))
        .filter(|(id, s)| lobby.matched.get(id) != Some(&s.turn))
        .collect();
    waiting.sort_by_key(|(id, s)| (s.turn, *id));
    while !waiting.is_empty() {
        let (a, mine) = waiting.remove(0);
        let Some(at) = waiting
            .iter()
            .position(|(b, s)| s.game == mine.game && !s.skip.contains(&a) && !mine.skip.contains(b))
        else {
            continue;
        };
        let (b, other) = waiting.remove(at);
        for (me, turn, peer, first) in [(a, mine.turn, b, true), (b, other.turn, a, false)] {
            lobby.matched.insert(me, turn);
            let name = lobby.players[&peer].name.clone();
            if lobby.players[&me].tx.is_some() {
                start_match(lobby, me, peer, &name, first);
            } else {
                copies::tell(lobby, json!({ "k": "match", "id": me, "turn": turn, "peer": { "id": peer, "name": name }, "first": first }));
            }
        }
    }
}

fn start_match(lobby: &mut Lobby, id: u64, peer: u64, name: &str, first: bool) {
    if let Some(p) = lobby.players.get_mut(&id) {
        p.search = None;
        p.room = Some(peer);
        p.post(json!({ "t": "match", "peer": { "id": peer, "name": name }, "first": first }).to_string());
    }
}

/// Strangers can't send each other anything: only a room, an invitation by username, a friendship or Football's list connects two players
fn may_talk(lobby: &Lobby, a: u64, b: u64) -> bool {
    // The opponent may be on another copy that this one has not heard of yet
    if lobby.players.get(&a).is_some_and(|p| p.room == Some(b) || p.calls.contains(&b)) {
        return true;
    }
    match (lobby.players.get(&a), lobby.players.get(&b)) {
        (Some(a), Some(b)) => (a.lobby && b.lobby) || are_friends(a, b),
        _ => false,
    }
}

fn send_player(lobby: &Lobby, to: u64, value: Value) -> bool {
    if copies::home(to) != lobby.origin {
        return copies::tell(lobby, json!({ "k": "to", "id": to, "m": value }));
    }
    lobby.players.get(&to).is_some_and(|p| p.joined && p.post(value.to_string()))
}

fn send_error(lobby: &Lobby, to: u64, reason: &str) {
    if let Some(player) = lobby.players.get(&to) {
        player.post(json!({ "t": "error", "reason": reason }).to_string());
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
                if remove_player(&mut lobby, other).is_some_and(|p| p.tx.is_none()) {
                    copies::tell(&lobby, json!({ "k": "drop", "id": other }));
                }
            }
        }
        if let Some(me) = lobby.players.get_mut(&id) {
            me.joined = true;
            me.name = name;
            me.code = code;
            me.friends = parse_codes(msg.get("friends"));
            me.lobby = msg.get("lobby").and_then(|v| v.as_bool()).unwrap_or(true);
            let me = me.clone();
            me.post(json!({ "t": "welcome", "id": id, "code": me.code }).to_string());
            tell_friends(&lobby, &me, &HashSet::new());
        }
        claim_name(&mut lobby, id);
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
            claim_name(&mut lobby, id);
            broadcast_players(&lobby);
        }
        "call" => {
            let name = msg.get("name").and_then(|v| v.as_str()).unwrap_or("");
            let to = who_is(&lobby, name).filter(|to| *to != id);
            let called = to.and_then(|to| {
                let invite = json!({
                    "t": "invite",
                    "from": { "id": id, "name": my_name },
                    "game": parse_game(msg.get("game")),
                    "call": true,
                });
                allow_call(&mut lobby, id, to);
                allow_call(&mut lobby, to, id);
                send_player(&lobby, to, invite).then_some(to)
            });
            let name = called.map_or(sanitize_name(Some(name), id), |to| lobby.players[&to].name.clone());
            if let Some(me) = lobby.players.get(&id) {
                me.post(json!({ "t": "called", "name": name, "id": called }).to_string());
            }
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
            close_room(&mut lobby, id);
            let turn = SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64);
            // A new search never looks like the one that already got an opponent
            let turn = lobby.matched.get(&id).map_or(turn, |old| turn.max(old + 1));
            if let Some(me) = lobby.players.get_mut(&id) {
                // A new list of whom to skip does not lose the place in the queue
                let turn = me.search.as_ref().map_or(turn, |s| s.turn);
                me.search = game.map(|game| Search { game, skip, turn });
            }
            find_matches(&mut lobby);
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
                me.post(json!({ "t": "pong", "ts": ts }).to_string());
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
            if lobby.players.get(&id).is_some_and(|p| p.room == Some(to)) {
                close_room(&mut lobby, id);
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
    if state.inner.lock().unwrap().players.values().filter(|p| p.tx.is_some()).count() >= MAX_PLAYERS {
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
        let id = lobby.origin << 32 | lobby.next_id;
        lobby.players.insert(id, Player::new(Some(tx)));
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
                    Some(Ok(Message::Text(text))) => {
                        handle_text(&state, id, text.as_str());
                        state.changed.notify_one();
                    }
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
    leave(&mut state.inner.lock().unwrap(), id);
    state.changed.notify_one();
}

async fn root() -> Html<&'static str> {
    Html(include_str!("../site/index.html"))
}

/// Both apps of the newest release. The files are on GitHub (scripts/release.mjs puts them there), nothing passes through here
async fn download() -> Html<&'static str> {
    Html(include_str!("../site/download.html"))
}

async fn logo() -> impl IntoResponse {
    ([(header::CONTENT_TYPE, "image/webp"), (header::CACHE_CONTROL, "public, max-age=86400")], include_bytes!("../site/orbit.webp").as_slice())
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
            // A room is counted at one of its two players; the other one may already be gone
            "rooms": lobby.players.iter().filter(|(id, p)| p.room.is_some_and(|r| **id < r || !lobby.players.contains_key(&r))).count(),
            "copies": lobby.copies.len() + 1,
            "instance": format!("{:05x}", lobby.origin),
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

/// The version every phone should have: written by scripts/publish-update.mjs, which also commits it, so a push publishes it
const CONTENT: &str = include_str!("../content.json");

/// The short answer to "is there anything new?": the hashes, without the list of files
fn version_of(content: &str) -> Value {
    let all: Value = serde_json::from_str(content).unwrap_or_default();
    let mut version = json!({ "list": "/api/content" });
    for key in ["format", "batch", "time", "shell", "app", "versions", "parts"] {
        version[key] = all[key].clone();
    }
    version
}

const OPEN: [(header::HeaderName, &str); 2] = [(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*"), (header::CACHE_CONTROL, "no-store")];

async fn api_version() -> impl IntoResponse {
    (OPEN, Json(version_of(CONTENT)))
}

/// Every file of that version with its size and hash. The files themselves come from GitHub ("from")
async fn api_content() -> impl IntoResponse {
    (OPEN, [(header::CONTENT_TYPE, "application/json")], CONTENT)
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
    let state = AppState { copies: copies::Settings::from_env(), ..AppState::default() };
    if let Some(settings) = state.copies.clone() {
        tokio::spawn(copies::keep_in_touch(state.clone()));
        tokio::spawn(copies::look_for_others(state.clone(), settings));
    }
    let app = Router::new()
        .route("/", get(root))
        .route("/download", get(download))
        .route("/orbit.webp", get(logo))
        .route("/health", get(health))
        .route("/api/health", get(health))
        .route("/api/players", get(api_players))
        .route("/api/version", get(api_version))
        .route("/api/content", get(api_content))
        .route("/api/billboards", get(ads::billboards))
        .route("/api/ads", get(ads::ads))
        .route("/ws", get(ws_handler))
        .route("/copies", get(copies::accept))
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
pub(crate) mod tests {
    use super::*;

    #[test]
    fn phones_can_ask_for_the_version() {
        let (version, all) = (version_of(CONTENT), serde_json::from_str::<Value>(CONTENT).unwrap());
        assert_eq!(version["batch"], all["batch"]);
        assert!(version["parts"]["consolak"].is_string() && version["parts"]["duel"].is_string());
        assert!(version["time"].is_u64() && version["shell"].is_u64());
        assert!(version["files"].is_null(), "the list is asked for only when the hash is another one");
        assert!(all["from"].as_str().unwrap().starts_with("https://") && all["files"].as_object().unwrap().len() > 100);
    }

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

    pub type Inbox = mpsc::Receiver<String>;

    pub fn connect(state: &AppState, id: u64, hello: Value) -> Inbox {
        let (tx, rx) = mpsc::channel(64);
        state.inner.lock().unwrap().origin = copies::home(id);
        state.inner.lock().unwrap().players.insert(id, Player::new(Some(tx)));
        handle_text(state, id, &hello.to_string());
        rx
    }

    /// The last message of this kind, and nothing left in the inbox
    pub fn last(rx: &mut Inbox, kind: &str) -> Option<Value> {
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

    pub fn find(state: &AppState, id: u64, game: &str, skip: Value) {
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
        assert_eq!(last(&mut inbox[0], "match").unwrap(), json!({"t":"match","peer":{"id":2,"name":"P2"},"first":true}));
        assert_eq!(last(&mut inbox[1], "match").unwrap(), json!({"t":"match","peer":{"id":1,"name":"P1"},"first":false}));
        assert!(last(&mut inbox[2], "match").is_none(), "the third goes on searching");
        handle_text(&state, 1, &signal);
        assert_eq!(last(&mut inbox[1], "signal").unwrap()["from"], 1);

        // No way between the two phones: they leave the room and don't get each other again
        handle_text(&state, 1, &json!({"t":"invite-cancel","to":2,"failed":true}).to_string());
        let told = last(&mut inbox[1], "invite-cancel").unwrap();
        assert_eq!((&told["from"]["id"], &told["failed"]), (&json!(1), &json!(true)));
        assert!(state.inner.lock().unwrap().players.values().all(|p| p.room.is_none()));
        find(&state, 2, "duel@1", json!([1, 3]));
        find(&state, 1, "duel@1", json!([]));
        assert_eq!(last(&mut inbox[0], "match").unwrap()["peer"]["id"], 3);
        assert!(last(&mut inbox[1], "match").is_none());

        remove_player(&mut state.inner.lock().unwrap(), 3);
        let lobby = state.inner.lock().unwrap();
        assert!(lobby.players[&1].room.is_none(), "a room ends with its first player");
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
    fn a_username_belongs_to_one_player_who_can_be_invited_by_it() {
        let state = AppState::default();
        let mut a = connect(&state, 1, json!({"t":"hello","name":"Ali","lobby":false}));
        let mut b = connect(&state, 2, json!({"t":"hello","name":"Sara_7","lobby":false}));
        let mut c = connect(&state, 3, json!({"t":"hello","name":"sara_7","lobby":false}));
        assert!(last(&mut b, "taken").is_none());
        assert_eq!(last(&mut c, "taken").unwrap()["name"], "sara_7");

        handle_text(&state, 1, &json!({"t":"call","name":"SARA_7","game":"duel@1"}).to_string());
        assert_eq!(last(&mut a, "called").unwrap(), json!({"t":"called","name":"Sara_7","id":2}));
        assert_eq!(last(&mut b, "invite").unwrap(), json!({"t":"invite","from":{"id":1,"name":"Ali"},"game":"duel@1","call":true}));
        assert!(last(&mut c, "invite").is_none());
        handle_text(&state, 2, &json!({"t":"invite-reply","to":1,"accept":true}).to_string());
        assert_eq!(last(&mut a, "invite-reply").unwrap()["accept"], true);
        handle_text(&state, 1, &json!({"t":"signal","to":2,"data":"offer"}).to_string());
        assert_eq!(last(&mut b, "signal").unwrap()["data"], "offer");
        handle_text(&state, 3, &json!({"t":"signal","to":2,"data":"offer"}).to_string());
        assert!(last(&mut b, "signal").is_none(), "nobody else reaches them");

        for name in ["nobody", "ali", ""] {
            handle_text(&state, 1, &json!({"t":"call","name":name}).to_string());
            assert_eq!(last(&mut a, "called").unwrap()["id"], Value::Null, "{name}");
        }
        leave(&mut state.inner.lock().unwrap(), 2);
        assert_eq!(last(&mut a, "gone").unwrap()["id"], 2);
        handle_text(&state, 3, &json!({"t":"name","name":"Sara_7"}).to_string());
        assert!(last(&mut c, "taken").is_none(), "free again");
        handle_text(&state, 1, &json!({"t":"call","name":"sara_7"}).to_string());
        assert_eq!(last(&mut a, "called").unwrap()["id"], 3);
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
