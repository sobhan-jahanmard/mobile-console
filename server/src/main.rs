// Consolak online lobby server: presence plus WebRTC signaling for online multiplayer.
// Gameplay never passes through this process: once two players accept an invite, their phones
// connect directly over a WebRTC data channel. The server only relays lobby and signaling JSON.
//
// Run:  npm run server   (or: cargo run --manifest-path server/Cargo.toml)
// Env:  ONLINE_ADDR (default 0.0.0.0:8787)
//
// WebSocket /ws protocol (JSON):
//   client -> server: {t:'hello', name}
//   server -> client: {t:'welcome', id}
//   server -> all:    {t:'players', players:[{id, name}]}
//   client -> server: {t:'name', name}
//   client -> server: {t:'invite', to}            -> target: {t:'invite', from:{id,name}}
//   client -> server: {t:'invite-reply', to, accept} -> target: {t:'invite-reply', from:{id,name}, accept}
//   client -> server: {t:'invite-cancel', to}     -> target: {t:'invite-cancel', from:{id,name}}
//   client -> server: {t:'signal', to, data}      -> target: {t:'signal', from, data}
//   client -> server: {t:'ping', ts}              -> sender: {t:'pong', ts}
//   server -> client: {t:'error', reason}

use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use axum::extract::ws::{Message, WebSocket, WebSocketUpgrade};
use axum::extract::State;
use axum::http::header;
use axum::response::IntoResponse;
use axum::routing::get;
use axum::{Json, Router};
use serde_json::{json, Value};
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

struct Player {
    name: String,
    joined: bool,
    tx: mpsc::Sender<String>,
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
        .filter(|(_, p)| p.joined)
        .map(|(id, p)| (*id, p))
        .collect();
    list.sort_by_key(|(id, _)| *id);
    list.into_iter()
        .map(|(id, p)| json!({ "id": id, "name": p.name }))
        .collect()
}

fn broadcast_players(lobby: &Lobby) {
    let payload = json!({ "t": "players", "players": player_list(lobby) }).to_string();
    for player in lobby.players.values().filter(|p| p.joined) {
        let _ = player.tx.try_send(payload.clone());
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
        if let Some(me) = lobby.players.get_mut(&id) {
            me.joined = true;
            me.name = name;
        }
        if let Some(me) = lobby.players.get(&id) {
            let _ = me
                .tx
                .try_send(json!({ "t": "welcome", "id": id }).to_string());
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
            }
            broadcast_players(&lobby);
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
            });
            if !send_player(&lobby, to, payload) {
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
            Some(text) = rx.recv() => Message::Text(text.into()),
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
    let was_joined = lobby.players.remove(&id).map(|p| p.joined).unwrap_or(false);
    if was_joined {
        broadcast_players(&lobby);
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
}
