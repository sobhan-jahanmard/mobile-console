// Several copies of this server act as one. Vercel starts and stops copies as it likes, and a player's connection ends up
// on any of them. A copy with players therefore opens a WebSocket to the public address of the server itself (/copies).
// It arrives at whichever copy Vercel picks at that moment: at this one, then it is closed again, or at another one, then
// the two are linked. All copies ask the same router, so they meet at the same one and form one net. Nothing is stored.
//
// Env:  ONLINE_COPIES  the public address, wss://…/copies     ONLINE_COPIES_KEY  a secret that all copies share
//       Without both a copy stays alone.
//
// Every message goes to every copy: {k, o: who sent it, n: its number}. A copy passes on what it has not seen yet.
//   hi     from                              first message on a link, not passed on
//   at     players:[…]                       everyone who is connected to copy o; on a change, and every few seconds
//   to     id, m                             m is for player id
//   match  id, turn, peer:{id,name}, first   player id gets this opponent, if the search with this turn still runs
//   drop   id                                the same app came back on another copy

use super::*;
use std::collections::VecDeque;

use axum::http::HeaderMap;
use futures_util::{Sink, SinkExt, Stream, StreamExt};
use tokio_tungstenite::tungstenite::{self, client::IntoClientRequest};

/// Without a sign of life a copy and its players are gone
const SILENCE: Duration = Duration::from_secs(10);
const BEAT: Duration = Duration::from_secs(3);
/// A link older than this gets a second one next to it before it ends
const OLD_LINK: Duration = Duration::from_secs(200);

pub struct Copy {
    seen: Instant,
    newest: u64,
    recent: VecDeque<u64>,
}

pub struct Link {
    peer: u64,
    since: Instant,
    tx: mpsc::Sender<String>,
}

#[derive(Clone)]
pub struct Settings {
    url: String,
    key: String,
}

impl Settings {
    pub fn from_env() -> Option<Self> {
        let var = |name| std::env::var(name).ok().filter(|v| !v.is_empty());
        Some(Self { url: var("ONLINE_COPIES")?, key: var("ONLINE_COPIES_KEY").filter(|k| k.len() >= 32)? })
    }
    fn allows(&self, headers: &HeaderMap) -> bool {
        let given = headers.get(header::AUTHORIZATION).and_then(|v| v.to_str().ok()).unwrap_or("");
        // Compared as hashes, so the time it takes says nothing about the key
        Sha256::digest(given.as_bytes()) == Sha256::digest(format!("Bearer {}", self.key).as_bytes())
    }
}

/// Which copy a player is connected to
pub fn home(id: u64) -> u64 {
    id >> 32
}

/// To all other copies
pub fn tell(lobby: &Lobby, mut msg: Value) -> bool {
    if lobby.links.is_empty() {
        return false;
    }
    msg["o"] = json!(lobby.origin);
    msg["n"] = json!(lobby.number.fetch_add(1, Ordering::Relaxed) + 1);
    pass_on(lobby, &msg.to_string(), None);
    true
}

fn pass_on(lobby: &Lobby, text: &str, except: Option<u64>) {
    for (_, link) in lobby.links.iter().filter(|(id, _)| Some(**id) != except) {
        let _ = link.tx.try_send(text.to_string());
    }
}

fn snapshot(lobby: &Lobby) -> Value {
    let mut players: Vec<(&u64, &Player)> = lobby.players.iter().filter(|(_, p)| p.joined && p.tx.is_some()).collect();
    players.sort_by_key(|(id, _)| **id);
    let players: Vec<Value> = players
        .into_iter()
        .map(|(id, p)| {
            let mut friends: Vec<&String> = p.friends.iter().collect();
            friends.sort();
            let search = p.search.as_ref().map(|s| {
                let mut skip: Vec<&u64> = s.skip.iter().collect();
                skip.sort();
                json!({ "game": s.game, "turn": s.turn, "skip": skip })
            });
            json!({ "id": id, "name": p.name, "own": p.own_name, "lobby": p.lobby, "game": p.game, "code": p.code, "friends": friends,
                "busy": p.busy, "room": p.room, "search": search })
        })
        .collect();
    json!({ "k": "at", "players": players })
}

fn parse_player(v: &Value) -> Option<(u64, Player)> {
    let id = v["id"].as_u64()?;
    let search = v["search"].as_object().map(|s| Search {
        game: s["game"].as_str().unwrap_or("").to_string(),
        skip: s["skip"].as_array().into_iter().flatten().filter_map(|v| v.as_u64()).collect(),
        turn: s["turn"].as_u64().unwrap_or(0),
    });
    let mut p = Player::new(None);
    p.name = v["name"].as_str()?.to_string();
    p.own_name = v["own"].as_bool().unwrap_or(true);
    p.joined = true;
    p.lobby = v["lobby"].as_bool().unwrap_or(false);
    p.game = parse_game(v.get("game"));
    p.code = v["code"].as_str().unwrap_or("").to_string();
    p.friends = parse_codes(v.get("friends"));
    p.busy = v["busy"].as_bool().unwrap_or(false);
    p.room = v["room"].as_u64();
    p.search = search;
    Some((id, p))
}

/// The players of another copy as they are now. Ours hear about it like about a player here
fn take_players(lobby: &mut Lobby, origin: u64, list: Vec<(u64, Player)>) {
    let new: HashMap<u64, Player> = list.into_iter().filter(|(id, _)| home(*id) == origin).collect();
    let gone: Vec<u64> = lobby.players.keys().copied().filter(|id| home(*id) == origin && !new.contains_key(id)).collect();
    let mut news = false;
    for id in gone {
        if let Some(old) = remove_player(lobby, id) {
            news |= old.lobby;
            tell_friends(lobby, &old, &HashSet::new());
        }
    }
    for (id, p) in new {
        let old = lobby.players.insert(id, p.clone());
        let same = |f: fn(&Player) -> (&String, &String, bool)| old.as_ref().is_some_and(|o| f(o) == f(&p));
        if !same(|p| (&p.name, &p.code, p.busy)) || old.as_ref().is_some_and(|o| o.friends != p.friends) {
            tell_friends(lobby, &p, &old.as_ref().map(|o| o.friends.clone()).unwrap_or_default());
        }
        news |= match &old {
            Some(o) => (o.lobby, &o.game) != (p.lobby, &p.game) || (p.lobby && o.name != p.name),
            None => p.lobby,
        };
    }
    if news {
        broadcast_players(lobby);
    }
}

fn receive(lobby: &mut Lobby, link: u64, text: &str) {
    let Ok(msg) = serde_json::from_str::<Value>(text) else { return };
    let (Some(origin), Some(n)) = (msg["o"].as_u64(), msg["n"].as_u64()) else { return };
    if origin == lobby.origin {
        return;
    }
    let copy = lobby.copies.entry(origin).or_insert_with(|| Copy { seen: Instant::now(), newest: 0, recent: VecDeque::new() });
    if copy.recent.contains(&n) {
        return;
    }
    copy.seen = Instant::now();
    copy.recent.push_back(n);
    if copy.recent.len() > 512 {
        copy.recent.pop_front();
    }
    pass_on(lobby, text, Some(link));

    let id = msg["id"].as_u64().unwrap_or(0);
    match msg["k"].as_str().unwrap_or("") {
        "at" => {
            let copy = lobby.copies.get_mut(&origin).unwrap();
            if n > copy.newest {
                copy.newest = n;
                let list = msg["players"].as_array().into_iter().flatten().filter_map(parse_player).collect();
                take_players(lobby, origin, list);
                find_matches(lobby);
            }
        }
        "to" if home(id) == lobby.origin => {
            if let Some(from) = msg["m"]["from"]["id"].as_u64().filter(|_| msg["m"]["call"] == true) {
                allow_call(lobby, id, from);
            }
            send_player(lobby, id, msg["m"].clone());
            // The other one left the room
            if msg["m"]["t"] == "invite-cancel" {
                if let Some(p) = lobby.players.get_mut(&id).filter(|p| p.room.is_some() && p.room == msg["m"]["from"]["id"].as_u64()) {
                    p.room = None;
                }
            }
        }
        "match" if home(id) == lobby.origin => {
            let peer = msg["peer"]["id"].as_u64().unwrap_or(0);
            let runs = lobby.players.get(&id).is_some_and(|p| p.search.as_ref().is_some_and(|s| Some(s.turn) == msg["turn"].as_u64()));
            if runs {
                start_match(lobby, id, peer, msg["peer"]["name"].as_str().unwrap_or(""), msg["first"] == true);
            } else {
                // Stopped or left in the same moment: the opponent goes on searching
                let name = lobby.players.get(&id).map(|p| p.name.clone()).unwrap_or_default();
                let sorry = json!({ "t": "invite-cancel", "from": { "id": id, "name": name }, "failed": false });
                send_player(lobby, peer, sorry);
                if let Some(p) = lobby.players.get_mut(&peer).filter(|p| p.room == Some(id)) {
                    p.room = None;
                }
            }
        }
        "drop" if home(id) == lobby.origin => leave(lobby, id),
        _ => {}
    }
}

/// Tells the others who is here, and forgets copies that have become silent
pub async fn keep_in_touch(state: AppState) {
    let (mut last, mut at) = (Value::Null, Instant::now());
    loop {
        let _ = timeout(BEAT, state.changed.notified()).await;
        {
            let mut lobby = state.inner.lock().unwrap();
            let silent: Vec<u64> = lobby.copies.iter().filter(|(_, c)| c.seen.elapsed() > SILENCE).map(|(o, _)| *o).collect();
            for origin in silent {
                lobby.copies.remove(&origin);
                take_players(&mut lobby, origin, Vec::new());
            }
            let Lobby { matched, players, .. } = &mut *lobby;
            matched.retain(|id, _| players.contains_key(id));
            find_matches(&mut lobby);
            let now = snapshot(&lobby);
            if now != last || at.elapsed() >= BEAT - Duration::from_millis(200) {
                tell(&lobby, now.clone());
                (last, at) = (now, Instant::now());
            }
        }
        tokio::time::sleep(Duration::from_millis(20)).await;
    }
}

/// One connection between two copies. dialed: we opened it
async fn link(state: AppState, tx: mpsc::Sender<String>, mut rx: mpsc::Receiver<String>, dialed: bool) {
    let origin = state.inner.lock().unwrap().origin;
    let _ = tx.try_send(json!({ "k": "hi", "from": origin }).to_string());
    let Ok(Some(hi)) = timeout(Duration::from_secs(5), rx.recv()).await else { return };
    let Some(peer) = serde_json::from_str::<Value>(&hi).ok().and_then(|v| v["from"].as_u64()) else { return };
    let id = {
        let mut lobby = state.inner.lock().unwrap();
        if peer == origin || dialed && lobby.links.values().any(|l| l.peer == peer && l.since.elapsed() < OLD_LINK) {
            return;
        }
        lobby.next_link += 1;
        let id = lobby.next_link;
        lobby.links.insert(id, Link { peer, since: Instant::now(), tx });
        tell(&lobby, snapshot(&lobby));
        id
    };
    let end = tokio::time::sleep(MAX_AGE);
    tokio::pin!(end);
    loop {
        tokio::select! {
            _ = &mut end => break,
            text = timeout(SILENCE, rx.recv()) => {
                let Ok(Some(text)) = text else { break };
                let mut lobby = state.inner.lock().unwrap();
                receive(&mut lobby, id, &text);
                // Our players may have changed by it; keep_in_touch only sends what is new
                state.changed.notify_one();
                // Without players of its own a copy keeps nobody awake
                if dialed && !lobby.players.values().any(|p| p.tx.is_some()) { break }
            }
        }
    }
    state.inner.lock().unwrap().links.remove(&id);
}

/// Runs a link over a WebSocket of either library
async fn over<S, M, E>(state: AppState, socket: S, dialed: bool, pack: fn(String) -> M, unpack: fn(M) -> Option<String>)
where
    S: Stream<Item = Result<M, E>> + Sink<M> + Send + 'static,
    M: Send + 'static,
    E: Send + 'static,
{
    let (mut sink, mut stream) = socket.split();
    let (out, mut outbox) = mpsc::channel::<String>(1024);
    let (inbox, rx) = mpsc::channel::<String>(1024);
    let reader = tokio::spawn(async move {
        while let Some(Ok(msg)) = stream.next().await {
            if let Some(text) = unpack(msg) {
                if inbox.send(text).await.is_err() {
                    break;
                }
            }
        }
    });
    let writer = async move {
        while let Some(text) = outbox.recv().await {
            if !matches!(timeout(Duration::from_secs(5), sink.send(pack(text))).await, Ok(Ok(()))) {
                break;
            }
        }
        let _ = timeout(Duration::from_secs(2), sink.close()).await;
    };
    tokio::join!(link(state, out, rx, dialed), writer);
    reader.abort();
}

pub async fn accept(ws: WebSocketUpgrade, headers: HeaderMap, State(state): State<AppState>) -> Response {
    if !state.copies.as_ref().is_some_and(|s| s.allows(&headers)) {
        return StatusCode::NOT_FOUND.into_response();
    }
    ws.on_upgrade(move |socket| {
        over(state, socket, false, |text| Message::Text(text.into()), |msg| match msg {
            Message::Text(text) => Some(text.to_string()),
            _ => None,
        })
    })
}

/// As long as someone is connected here: which copy does the public address lead to now?
pub async fn look_for_others(state: AppState, settings: Settings) {
    loop {
        let (alone, idle) = {
            let lobby = state.inner.lock().unwrap();
            (lobby.links.is_empty(), !lobby.players.values().any(|p| p.joined && p.tx.is_some()))
        };
        if !idle {
            let mut request = settings.url.as_str().into_client_request().expect("ONLINE_COPIES is an address");
            request.headers_mut().insert(header::AUTHORIZATION, format!("Bearer {}", settings.key).parse().expect("ONLINE_COPIES_KEY"));
            match timeout(Duration::from_secs(8), tokio_tungstenite::connect_async(request)).await {
                Ok(Ok((socket, _))) => {
                    tokio::spawn(over(state.clone(), socket, true, |text| tungstenite::Message::Text(text.into()), |msg| match msg {
                        tungstenite::Message::Text(text) => Some(text.to_string()),
                        _ => None,
                    }));
                }
                Ok(Err(e)) => eprintln!("copies: {e}"),
                Err(_) => eprintln!("copies: no answer"),
            }
        }
        tokio::time::sleep(if idle { Duration::from_millis(300) } else if alone { Duration::from_secs(2) } else { Duration::from_secs(5) }).await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::tests::{connect, find, last, Inbox};

    /// Two copies with a link that the test carries by hand
    struct Pair {
        a: AppState,
        b: AppState,
        from_a: Inbox,
        from_b: Inbox,
    }
    impl Pair {
        fn new() -> Self {
            let (a, b) = (AppState::default(), AppState::default());
            a.inner.lock().unwrap().origin = 1;
            b.inner.lock().unwrap().origin = 2;
            let join = |state: &AppState, peer| {
                let (tx, rx) = mpsc::channel(256);
                state.inner.lock().unwrap().links.insert(1, Link { peer, since: Instant::now(), tx });
                rx
            };
            Self { from_a: join(&a, 2), from_b: join(&b, 1), a, b }
        }
        /// Both say who is there, then everything is carried over until nobody has anything to say
        fn sync(&mut self) {
            for state in [&self.a, &self.b] {
                let lobby = state.inner.lock().unwrap();
                tell(&lobby, snapshot(&lobby));
            }
            loop {
                let mut quiet = true;
                while let Ok(text) = self.from_a.try_recv() {
                    receive(&mut self.b.inner.lock().unwrap(), 1, &text);
                    quiet = false;
                }
                while let Ok(text) = self.from_b.try_recv() {
                    receive(&mut self.a.inner.lock().unwrap(), 1, &text);
                    quiet = false;
                }
                if quiet {
                    return;
                }
            }
        }
    }
    const A: u64 = 1 << 32;
    const B: u64 = 2 << 32;

    #[test]
    fn two_players_on_two_copies_are_matched_once_and_reach_each_other() {
        let mut two = Pair::new();
        let mut ali = connect(&two.a, A + 1, json!({"t":"hello","name":"Ali","lobby":false}));
        let mut sam = connect(&two.b, B + 1, json!({"t":"hello","name":"Sam","lobby":false}));
        let mut nik = connect(&two.b, B + 2, json!({"t":"hello","name":"Nik","lobby":false}));
        two.sync();
        find(&two.a, A + 1, "duel@1", json!([]));
        std::thread::sleep(Duration::from_millis(3));
        find(&two.b, B + 1, "duel@1", json!([]));
        two.sync();
        assert_eq!(last(&mut ali, "match").unwrap(), json!({"t":"match","peer":{"id":B+1,"name":"Sam"},"first":true}));
        assert_eq!(last(&mut sam, "match").unwrap(), json!({"t":"match","peer":{"id":A+1,"name":"Ali"},"first":false}));
        two.sync();
        assert!(last(&mut ali, "match").is_none() && last(&mut sam, "match").is_none(), "only once");
        handle_text(&two.b, B + 1, &json!({"t":"signal","to":A+1,"data":{"x":1}}).to_string());
        handle_text(&two.b, B + 2, &json!({"t":"signal","to":A+1,"data":{"x":2}}).to_string());
        two.sync();
        assert_eq!(last(&mut ali, "signal").unwrap()["data"], json!({"x":1}), "and nobody else reaches them");
        assert_eq!(last(&mut nik, "error").unwrap()["reason"], "offline");
        handle_text(&two.a, A + 1, &json!({"t":"invite-cancel","to":B+1,"failed":true}).to_string());
        two.sync();
        assert_eq!(last(&mut sam, "invite-cancel").unwrap()["failed"], true);
        assert!(two.b.inner.lock().unwrap().players[&(B + 1)].room.is_none());
    }

    #[test]
    fn a_search_that_was_stopped_meanwhile_sends_the_other_one_back() {
        let mut two = Pair::new();
        let mut ali = connect(&two.a, A + 1, json!({"t":"hello","name":"Ali","lobby":false}));
        let mut sam = connect(&two.b, B + 1, json!({"t":"hello","name":"Sam","lobby":false}));
        find(&two.b, B + 1, "duel@1", json!([]));
        two.sync();
        find(&two.a, A + 1, "duel@1", json!([]));                       // copy 1 decides, and Sam stops before he hears it
        handle_text(&two.b, B + 1, &json!({"t":"find","on":false}).to_string());
        two.sync();
        assert!(last(&mut sam, "match").is_none());
        assert_eq!(last(&mut ali, "invite-cancel").unwrap()["from"]["id"], B + 1);
        assert!(two.a.inner.lock().unwrap().players[&(A + 1)].room.is_none());
    }

    #[test]
    fn friends_on_two_copies_see_and_invite_each_other() {
        let (ka, kb) = ("ali-secret-key-0001", "sara-secret-key-0002");
        let mut two = Pair::new();
        let mut ali = connect(&two.a, A + 1, json!({"t":"hello","name":"Ali","key":ka,"friends":[friend_code(kb)],"lobby":false}));
        let mut sara = connect(&two.b, B + 1, json!({"t":"hello","name":"Sara","key":kb,"friends":[friend_code(ka)],"lobby":false}));
        two.sync();
        assert_eq!(last(&mut ali, "friends").unwrap()["friends"][0]["id"], B + 1);
        assert_eq!(last(&mut sara, "friends").unwrap()["friends"][0]["id"], A + 1);
        handle_text(&two.a, A + 1, &json!({"t":"invite","to":B+1,"game":"duel@1"}).to_string());
        two.sync();
        assert_eq!(last(&mut sara, "invite").unwrap()["from"]["id"], A + 1);
        // Sara's app connects again and arrives at the other copy: the old connection ends
        let _new = connect(&two.a, A + 2, json!({"t":"hello","name":"Sara","key":kb,"friends":[friend_code(ka)],"lobby":false}));
        two.sync();
        two.sync();
        assert_eq!(last(&mut ali, "friends").unwrap()["friends"], json!([{"code":friend_code(kb),"id":A+2,"name":"Sara","busy":false}]));
        assert!(!two.b.inner.lock().unwrap().players.contains_key(&(B + 1)));
        // The whole copy disappears
        take_players(&mut two.b.inner.lock().unwrap(), 1, Vec::new());
        assert!(two.b.inner.lock().unwrap().players.is_empty());
    }

    #[test]
    fn a_username_is_found_on_another_copy() {
        let mut two = Pair::new();
        let mut ali = connect(&two.a, A + 1, json!({"t":"hello","name":"Ali","lobby":false}));
        let mut sam = connect(&two.b, B + 1, json!({"t":"hello","name":"Sam","lobby":false}));
        two.sync();
        let mut other = connect(&two.a, A + 2, json!({"t":"hello","name":"sam","lobby":false}));
        assert!(last(&mut other, "taken").is_some());
        handle_text(&two.a, A + 1, &json!({"t":"call","name":"sam","game":"duel@1"}).to_string());
        two.sync();
        assert_eq!(last(&mut ali, "called").unwrap(), json!({"t":"called","name":"Sam","id":B+1}));
        assert_eq!(last(&mut sam, "invite").unwrap()["from"]["id"], A + 1);
        handle_text(&two.b, B + 1, &json!({"t":"invite-reply","to":A+1,"accept":true}).to_string());
        two.sync();
        two.sync();
        assert_eq!(last(&mut ali, "invite-reply").unwrap()["accept"], true);
        leave(&mut two.b.inner.lock().unwrap(), B + 1);
        two.sync();
        assert_eq!(last(&mut ali, "gone").unwrap()["id"], B + 1);
    }

    #[test]
    fn a_match_with_someone_not_heard_of_yet_works_too() {
        let mut two = Pair::new();
        let mut ali = connect(&two.a, A + 1, json!({"t":"hello","name":"Ali","lobby":false}));
        let mut sam = connect(&two.b, B + 1, json!({"t":"hello","name":"Sam","lobby":false}));
        find(&two.a, A + 1, "duel@1", json!([]));
        // A third copy knows both and matches them, before copy 1 knows that Sam exists
        let turn = two.a.inner.lock().unwrap().players[&(A + 1)].search.as_ref().unwrap().turn;
        let text = json!({"k":"match","o":3,"n":1,"id":A+1,"turn":turn,"peer":{"id":B+1,"name":"Sam"},"first":true}).to_string();
        receive(&mut two.a.inner.lock().unwrap(), 9, &text);
        assert_eq!(last(&mut ali, "match").unwrap()["peer"]["id"], B + 1);
        handle_text(&two.a, A + 1, &json!({"t":"signal","to":B+1,"data":"offer"}).to_string());
        assert!(last(&mut ali, "error").is_none());
        two.sync();
        assert_eq!(last(&mut sam, "signal").unwrap()["data"], "offer");
    }

    #[test]
    fn a_message_that_comes_twice_counts_once() {
        let two = Pair::new();
        let mut sam = connect(&two.b, B + 1, json!({"t":"hello","name":"Sam","lobby":false}));
        let text = json!({"k":"to","o":1,"n":7,"id":B+1,"m":{"t":"signal","from":A+1,"data":1}}).to_string();
        receive(&mut two.b.inner.lock().unwrap(), 1, &text);
        assert!(last(&mut sam, "signal").is_some());
        receive(&mut two.b.inner.lock().unwrap(), 2, &text);
        assert!(last(&mut sam, "signal").is_none());
    }
}
