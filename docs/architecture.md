# Architecture

The host phone runs the server and the simulation in one app. Its WebView opens `/host`, a TV browser opens `/tv`, and the QR code opens `/` on each guest phone. The room supports the host plus three guests. Clash of Elements uses two seats, so the host may watch while two guests play. The UI is Persian and right-to-left; physical left and right, including side selection, stay screen-relative.

![Host menu pad](images/menu-pad.png)
![TV menu](images/tv-menu.png)
![Host game pad](images/game-pad.png)
![The game on the phones, without a TV](images/phones-game.png)

## Updates

The app brings all files and a list of them with their hashes, `content.json`. The online server knows the version phones should have now: `GET /api/version` answers with the hashes and the versions people see (0.28.002), `GET /api/content` with the list in the same form. The server has no database; the list is `server/content.json`, built into it ([how to publish](development.md#send-an-update-to-the-phones)). It has two parts, **Consolak** and **Kombat**, each with a hash of all its files, and a batch hash for both together.

- **The page decides** (`web/host/updates.js`): it asks the server at the start and when a game is opened (at most once a minute), and compares the hash with its own. Only when it differs does it read the list. If the server doesn't answer, it reads the copy of the list on GitHub (branch `consolak-updates`). The files themselves always come from GitHub. **Consolak is updated when the app opens, Kombat when somebody opens Kombat.** Consolak's is required: the first page asks for it, there is no way back from that page (no cancel, Back does nothing), and every game asks for it too. Kombat's is only mentioned when Kombat is opened, its page can be left, and Kombat stays closed until it is here. If both wait then, both come at once, so a new Kombat never runs on an old Consolak. After Consolak alone, the batch hash is `<batch>.<Kombat's hash>` and the published list is kept (`using.later`): without internet the phone still knows that Kombat has to be updated first, so new and old code never play a match together. The menus do run beside an older Kombat, so they may only import the names of `controllers/duel/moves.js` that `tests/updates.test.mjs` lists. A match that is running is not stopped. Without a connection nobody knows of an update and everything plays as it is; a phone that hears of one but can't download it can only try again. One that needs a newer app says so and can be closed, but no game opens.
- **The app keeps the files** (`ContentStore.java`, `ContentStore.swift`; `scripts/dev-content.mjs` on the PC): it downloads over HTTPS only the files whose hash is missing, checks each against its hash, stores them by hash and serves them in place of its own. The page talks to it over the bridge (`fetch`, `use`, `ready`) and reads `GET /api/content` while it waits. A stopped download goes on where it was.
- **Playing online needs the newest version and internet.** The way into Multiplayer asks again (an answer up to 10 seconds old counts), and so does opening Friends or Random (`goOnline()` in `host.js`). While that runs, and without an answer, those two show only the check or Retry (`S.net`); a waiting update opens its page. Local works without internet.
- **Going back:** new files are on trial until the page has loaded and says `ready`. If it never does, the next start of the app uses the files from before. After two failures that update isn't offered again. Only a page that doesn't start is caught like this, not a mistake inside a game.
- **Other screens:** `/api/info` and every state carry the batch hash. A TV or guest page that was opened with another one loads itself again (`web/shared/net.js`).
- **Two phones online** play together only with the same code of that game: `rules` is a number made from its files (`games` in `content.json`).
- A newly installed app starts with its own files and deletes the downloaded ones.

## Files

| File | Responsibility |
|---|---|
| `web/host/menu.js` | Host-owned navigation, seat locks, ready checks, pause and rematch transitions |
| `web/host/updates.js` | Updates of Consolak and Kombat without a new app, see [Updates](#updates) |
| `web/host/username.js` | The username of this phone: a new `guest_123456789` at every start, until the player picks one |
| `web/host/hardware.js` | What this phone can draw smoothly: the recommended quality and resolution of the page before a game |
| `web/host/host.js` | Player connections, authoritative state, input validation, fixed 60 Hz simulation, adaptive capture and WebRTC senders |
| `controllers/` | One folder per controller, used by both the host and guests. `index.js` swaps them. See [its guide](../controllers/README.md) |
| `controllers/menu/` | Menu pad, the same with and without a TV: the menu itself (`web/shared/menu-view.js`) on the phone, selected by touch, with Back right next to Enter, plus the player name editor and fullscreen. An item with `data-tap` sends `tap:<id>`: `touch()` in `web/host/menu.js` moves the selection there with the select sound, and never does more. Only Enter (A) acts. Keyboard and Bluetooth pads still send directions |
| `controllers/duel/` | Clash of Elements pad: `pad.js` (multitouch stick and buttons, keyboard), `stick.js` (the floating stick, whose centre follows the thumb), `keys.js` (the four triangles: shape and hit areas), `buttons.js` (labels, places and bit order), `moves.js` (move list shown while paused), `phones.css` (the see-through pad over the game when there is no TV) |
| `controllers/football/` | Football pad: its own `buttons.js`, `haptics.js`, `moves.js` (controls for the guide and the pause page) and styles on top of the duel pad |
| `web/shared/labels.js`, `menu-view.js`, `qr.js` | Menu text, the menu screens as HTML and the join QR code, shared by the phones and the TV |
| `web/shared/stage.js` | The select page: each fighter whole on a stage beside the list, turned by a finger, the right stick, L1 or R1. Not 3D: 32 views in one sheet per outfit (`games/duel/assets/stands/`, made by `scripts/duel-stands.mjs`; size in `stand` of the manifest). The finger sends `turn<side>:<view>`, `turnStage()` in `web/host/menu.js` keeps it as `p.turn`, and every screen follows. A game without `stand` keeps the large pictures |
| `web/shared/menu.css` | The look of every menu, the console's own and the games': navy, thin blue lines, and a cyan glow around what is selected. The owner chose it (2026-12-24) over a teal redesign: **don't change the theme, the sounds or the first page without being asked**. The shared colours are variables in `base.css`. No orange, gold or brown: `tests/menu.test.mjs` checks it |
| `web/c/ctrl.js` | Automatic guest connection, gesture suppression and input transmission |
| `web/tv/` | Local menu rendering, join QR, status, results and streamed game video. `wired.js`: draws the game itself on a screen connected with a cable |
| `web/shared/net.js`, `rtc.js`, `video.js` | Reconnecting WebSocket transport, WebRTC, and the receiver with its live timing (TV and guests' phones) |
| `games/index.json`, `games/duel/` | Active game list, manifest, simulation (`sim.js`), every fighter's blows, throws, grab and finisher as data (`roster/<id>.js`), Babylon renderer (`view.js`), sound and assets. See [its guide](../games/README.md) |
| `games/football/` | Football, eleven against eleven: match and laws (`sim.js`), what players do (`actions.js`), team mates and computer (`brain.js`), ball flight (`ball.js`), renderer (`view.js`, `squads.js`, `moves.js`, `players.js`, `stadium.js`, `camera.js`, `hud.js`). No packs: `builtIn` in its manifest |
| `web/shared/online.js`, `web/host/lan.js`, `friends.js`, `online-stage.js` | Multiplayer: the lobby server's client and the direct line, the scan of the Wi-Fi, the friend book, and the picture on the invited phone |
| `web/host/voice.js`, `controllers/voice.js`, `web/shared/session.js` | Voice chat with the opponent online: who hears whom, its button, and the sound mode of iOS. See [Voice chat](#voice-chat) |
| `web/host/ticker.js`, `recover.js` | The match clock (one simulation step for each 60 Hz frame), and the way back to a running match after the phone ended the page |
| `scripts/dev-host.mjs` | Development HTTP server and relay. The Android and Swift hosts implement the same envelope |

## State and messages

```text
catalog → (transfer) → video → hub → sides → characters → arenas → loading → game → results
   ↕                            ↕                                             ↕        │
invite, settings   multi (Kombat) · online, guide (football)               paused      │
                                                                              └────────┴→ characters, hub or catalog
```

- The host receives relay joins and sends `state` to TVs and a personalized `ui` to each guest. The local controller calls the same navigation function directly. Player names are untrusted text. Use textContent or escape them.
- Menu commands use `{t:'nav', key, phase}`. The shared cursor controls the catalog, the picture page, the hub, settings, pause menu and results. `menuKeys()` in `labels.js` names the items of each screen in order, and `menu.js` acts on those names.
- **No setup.** The app opens with the catalog. `S` in `host.js` sees by itself what is there, and changes with it:
  - Network: Wi-Fi, then the phone's own hotspot (`lanIPv4` in both apps). `joinUrl` is empty without one. The host asks again every 2 s in the menus.
  - Display (`S.display`): a screen on a cable (`hdmi`), then a TV that opened `/tv` (`network`), then the phones. While HDMI is connected, a TV on the network gets no video and says so.
  - Controllers: every phone that scanned the code and every Bluetooth gamepad.
  - Language: that of the phone, until one is chosen in the settings.
- The catalog: on the left the TV box (HDMI, and the address when there is a network), under it the join code (only with a network), Home and Settings; on the right one row of games. The shared cursor counts the games first, then `homeKeys()` in `labels.js`. Settings has the language and the profile, which for now is only the username. Paused: Resume, Select new fighter (Restart in a game with one team), the game's main menu, Consolak home; in Kombat next to the fighter's move list in four tabs from easy to hard (Basics, Strikes, Strings, Specials: `MOVE_TABS` in `controllers/duel/moves.js`). Every player turns their own (`p.moves`, ←/→ or a touch), and a long page scrolls under the finger. Results: Rematch, then the same. Side aim and fighter selection belong to individual players. The first confirmation claims a side. A neutral confirmation takes the first free side.
- The fighters are a grid of small faces (`web/shared/menu-view.js`, `menu.css`) with room for twenty. Those with `"pro": true` in the manifest stand in the lowest rows, in a golden frame with the Pro seal. `rosterRows()` in `labels.js` deals the places: more Pro fighters take the empty rows above, and a full page gets one more row. `rosterStep()` is the way of the stick through them. For now Pro is only this mark: everybody can choose them. A match loads the bodies of its own two fighters only.
- When the phone ends the page to save memory, both apps open it again with `?recovered`, and `recover.js` puts the players back into their match. A short disconnect while choosing or loading does not leave the screen.
- **In the background** (another app, or the screen is off) the page is `hidden`: a running match goes to the pause page and all sound of the phone stops at once (`setAway()` of a game's `createAudio`). Coming back does not start the match by itself. The connections stay. The dev host with a TV is left out, because there the console sits in a tab behind the TV's.
- **Practice (Kombat):** two small buttons under Pause say how the opponent stands (`stance`) and whether he guards (`guard`). `S.dummy` = `{ low, guard }` is the same object the running `sim` reads, so a tap works at once. The dummy never counters.
- `/tv` checks the line itself, goes to the right port and says what is wrong on a browser older than 2019. The iPhone app checks its servers when it comes back from the background and opens them again if needed.
- The two occupied seats lock characters individually, then confirm readiness separately. Back unlocks or moves to the prior step. A new screen increments `phase`, invalidating delayed commands and asynchronous starts from a prior screen.
- `roster()` returns left then right. Controller numbers are independent of seats. The host passes each character ID as `ch` to `createSim`. Both players may choose the same fighter; the right side then wears the second outfit (`sk` in the snapshot, set by `sim.js`; the TV menu follows the same rule and shows `image2` from `manifest.json`). The current setup, TV guide and layout assume two seats and the duel controls. Extend those deliberately when adding another game type.
- Gameplay messages use `{t:'in', x, y, b, phase}`. The button bits from low to high are 1 to 4 (front punch, back punch, front kick, back kick), guard, grab (R1 on the pad, `THROW` in the code) and power (L1); the order is in `controllers/duel/buttons.js`. Pause is a menu command, separate from the combat bitmask.
- Players and the host may pause or resume. Pause stops simulation advancement and clears inputs. Losing a fighter or the last TV during a match pauses play; the match can then go on without a TV. A returning guest uses the same tab's session ID. A disconnected fighter keeps their seat until reconnect or exit. Losing a seated controller during setup returns both players to side selection.
- Browsers may refuse sound until someone presses a key or clicks on the TV page, again after every reload. `tv.js` tries a silent clip as soon as it opens. While the browser refuses, it covers the page with `#soundGate`, retries on every key, click and second, and sends `{t:'sound', ok:false}`. When no connected TV may play sound, the host pauses a running match, ignores menu commands and sets `soundWait` in `state`, so the phones show what to do. A TV that has not reported counts as allowed.
- The TV renders menus locally. Only gameplay uses the WebRTC video track. The visible frame excludes the bottom timing strip. The latency sampler still reads it from the original stream. Press D or open `/tv?stats` for diagnostics. F toggles TV fullscreen.

## Multiplayer

Kombat's menu has one **Multiplayer** (`"multiplayer": true` in the manifest, screen `multi`, `S.tab`). ←/→ or a touch changes the tab. Football keeps its own Online and Local.

| Tab | How it finds a player |
|---|---|
| Local | `lan.js` knocks on port 8080 of every address of the network (`/24`), now and then also on 8088. Who answers with `/shared/nearby.svg` is Consolak. The page then joins that phone's relay as a `ctrl` with the id `peer-<id>`, which is not a pad there. No server, no internet, no native code. One side finding the other is enough. **Play on this console** opens the sides for pads of this phone (QR code, TV, Bluetooth) |
| Friends | With the public server (`S.server` in `host.js`; on in the apps because `PUBLIC_URLS` in `online.js` has an address, `/host?server` opens it on the dev host; without it two codes, below): **Invite by username** sends `call` with a name, and the server passes the invitation on to whoever is online with it, or answers that nobody is. Share my username opens the phone's share sheet (`share` on both bridges). Friends saved by earlier versions (`friends.js`) still show |
| Random | Needs the public server too ("Coming soon" without it). The phone sends `find` with the game and its rules; the server puts the two who searched longest in a room and tells both (`match`). Both see the other's username and have to accept within 20 s (`S.online.found`, `acceptMatch()`); then one of them (`first`) makes the offer and runs the match. After a no the search goes on, without that player for a minute. The game has the suffix `~2` in the search, so a phone with the older way, which starts at once, is never matched with this one |

**Usernames** (`username.js`, `claim_name()` in `server/src/main.rs`): there is no database yet. A username belongs to whoever came online with it first, until they leave; the next one hears `taken` and gets the old name back, or a new guest name. Capitals don't matter. A picked name is saved on the phone only. An invitation by username lets the two reach each other (`calls`) as long as both are online.

Friends without a server (`codes.js`, `invite()` and `useCode()` in `host.js`):

1. **Invite a friend** makes the WebRTC offer, waits up to 5 s for the phone's own addresses (public STUN) and packs them with the key of the line into a code of about 200 characters. The phone's share sheet sends it.
2. The friend pastes the whole message in **I got a code**. That makes the answer and a reply code, which they send back.
3. The inviter pastes the reply, and the phones connect directly. If that takes more than 45 s, the code has failed and a new one is needed.

- A code is for one match: the addresses are those of that moment. Nobody is saved.
- People need longer than WebRTC waits. `patient` keeps the line alive until then, and the friend's phone tries the inviter's addresses again every 4 s.
- A code has the number of its invitation, the rules of the game and a checksum, so an old, foreign or cut-off message is refused with a reason. It carries the network address of its sender.
- What can still go wrong: iOS pauses an app in the background and routers forget a quiet line, so a slow reply may need a new code. There is no TURN server, so some mobile networks cannot connect at all.

All three then use the same line:

- Local, Random and friends with a server use the same invitation and the same WebRTC line. An id `lan-…` goes over the relay of the other phone, a number over the lobby server (`line()` in `host.js`).
- `syncOnline()` runs on every `refresh()` and derives everything from the open page: scan, lobby, search, and `busy`.
- In the menus the phone is present on both, so an invitation can open on any resting page (`RESTING`); declining goes back there. In a match, while choosing, or without Kombat's content it answers "busy".
- **The server only introduces.** `server/` (Rust, Axum) does friends, matchmaking, rooms and the exchange of WebRTC addresses. The match itself runs from phone to phone, and both close their connection to the server as soon as the direct line is open.
- **No direct line** within 20 s (45 s with codes), or WebRTC gives up: `noDirectLine()` tells the other phone and both show a page with the reason, Retry and Back (`S.online.failed`; Football shows a notice). There is no relay for the game, so nothing else can be done then. A search leaves that player out for a minute.
- Vercel ends every connection after 5 minutes and starts a new copy of the server then. So the client renews an idle connection after 4 (`renew()` in `createLobby`), and the server ends the others after 280 s (`MAX_AGE`).
- Vercel may run several copies of the server at once, each with some of the players. The copies connect to each other (`server/src/copies.rs`): every copy with players opens a WebSocket to the public address (`/copies`), which leads to whichever copy Vercel picks. So they meet at the same one and tell each other who is there. One of them makes the matches for all, and messages for a player elsewhere are passed on. The apps notice nothing of it.
- Without a server address (`hasServer()`) the app connects to the lobby only while a page that needs it is open. While `S.server` is off, that is only Football's list.

### Voice chat

With Friends and Random the two players can talk (`web/host/voice.js`, the button in `controllers/voice.js`). Not in Local, where they are in the same room, and not in Football.

- **Before the match** the page that asks (invitation, waiting, opponent found) has **Voice chat**, off every time (`S.online.voice`). It starts by itself only when both turned it on. With one of them off it is off for both, and nobody is asked.
- **In the match** the button is under pause, and at the top of the menus of an online match. Off: a press asks. The other one hears a ping and gets a golden ring for 20 s; a press there accepts. Nothing is heard before that.
- **On:** a press silences it for both. Only who silenced it can bring it back, without asking again.
- **Way:** one audio track on the match's own connection, agreed on over the data channel (`{t: 'voice'}`), so the server has nothing to do with it. The microphone is open only while both hear each other, and never in the background.
- **Apps:** the microphone needs the native part (`Microphone.java`, `HostWebView.swift`, `Info.plist`). Such an app says `mic` in `window.__device`. Older apps get the same pages without the button, so `SHELL` stays as it is; a phone with voice chat shows no button when the other one has none.
- **iOS** does not open the microphone while the page's sound is `playback`: `web/shared/session.js` switches to `play-and-record` for as long as it is open.

## Billboard

Behind the fighters two others hold a banner with an ad, a picture or a film. In the code it is the billboard. It is no piece of the arena but a part of its own, like a fighter: the arena only says where on its floor it stands and how wide the screen is (`SPOTS` in `games/duel/billboard.js`). It is inside the arena, 1.75 m behind the fighters. The first metre belongs to what they call up (horse, throne, standard).

- **Before every match** the host page asks the server two things (`web/shared/ads.js`): `GET /api/billboards`, which billboards there are (kept for 10 minutes, one is picked by chance), and `GET /api/ads?billboard=&arena=&lang=`, what this one shows. Nothing about the players goes along. Only games with `"billboard": true` in the manifest ask.
- **No database yet:** the lists are `server/billboards.json` and `server/ads.json`, built into the server (`server/src/ads.rs`), so a push to `main` publishes them. An ad may name where it runs with the lists `billboard`, `arena` and `lang`; those that fit take turns by chance.

| | Fields | Must be |
|---|---|---|
| Billboard | `id`, `model` | a `.glb` with a flat mesh called `screen` (UVs 0 to 1); the game brings the screen to the right width and stands the model's lowest point on the floor, so the model decides the height. With the points `pole_l` and `pole_r` it is a banner: a fighter holds each pole, and the meshes `screen` and `hem` move like cloth (they need enough points for that) |
| Ad | `id`, `kind` (`image` or `video`), `src`, `poster` for a film | 16:9 (another shape is cut at two sides), at most 2048 pixels wide; best 1280×720, a film H.264, short and without sound |

- **Who holds it:** two fighters by chance who are not in this match (`twoOthers` in `web/shared/ads.js`, `holders` in the state), new ones for every match. `games/duel/holders.js` draws them from light copies (`assets/holders/<id>.glb`, at most 18,000 triangles, pictures of 512 and one of 1024), because a whole fighter takes about 80 MB on a phone. They breathe, and their heads follow the fight. If one cannot load, the banner stands there without him.
- **Addresses** are `https://` or a file of the app (`/games/…/assets/…`, not for films: the apps' own servers can't send parts of a file). Another server must allow it with `Access-Control-Allow-Origin: *`, or WebGL refuses the picture.
- **Every screen:** the answer is `billboard` in the state, so a screen on a cable shows the same. A TV on Wi-Fi and guests get it inside the video. An invited phone online asks for its own ad (`online-stage.js`), because an address from another phone is not to be trusted.
- **When something is missing** (no internet, a broken file, a film the phone refuses to start) it shows the film's `poster`, or else the app's own banner with Consolak's picture. The match waits 2.5 s for it at most, and after a failure nobody asks again for a minute.
- **Cost:** a film sends at most 30 pictures a second to the GPU and stops while nothing is drawn (paused, in the background). It is always silent.
- **Try one on the PC:** `ADS=my-ads.json npm run dev` with a list like `server/ads.json`.

## The picture page before a game

Screen `video`, between the catalog and the game's own menu: quality (`S.gfx`) and resolution (`S.res`), chosen on the host phone or a Bluetooth pad. `openVideo()` in `host.js` fills `S.video` (`{checking, name, gfx, res}`), and Play waits for it. `hardware.js` decides in this order:

1. **What the phone is.** The apps set `window.__device` (`model`, `chip`, `memory` in MB, `hot`, `saver`) on the host page and fire `device` when it changes (`DeviceInfo.java`, `DeviceInfo.swift`). It is not in `/api/info`, because every phone on the network can read that. WebGL gives the name of the graphics chip. `chipClass()` puts known graphics chips in a class from 0 to 4, `socClass()` the processors of Android phones. The weakest of processor, graphics and memory decides. When neither has a known name, memory and the number of cores keep the measurement within one step.
2. **What it can do now.** `measure()` keeps the chip busy for half a second. That decides for unknown chips, and takes a known one a step down when it is two classes slower than it should be. The limits come from the published speed of those chips, not from measuring each phone.
3. **What it has to do.** One step down each for a picture that is also encoded (a Wi-Fi TV, guests' phones) and for heat or battery saver. Little memory and a small screen set a limit.
4. **What happened before.** `createFit()` counts the slow seconds of every match and remembers for a month if that step ran well (`mc.fit2.<game>.<tv|phone>`). A heavier step that ran well wins over the rest. Seconds while the phone is hot or saves power don't count.

A slow measurement, 3 and 4 together take a known phone down one step at most, so a strong phone is never told to use Low.

The recommended pair may still get simpler by itself in a match (`S.adapt`, `auto-` in the view's options). A pair the player chose stays exactly as it is, and is offered again next time (`mc.video.<game>`).

## No TV: the game on the phones

With no TV and no cable (`handheld()` in `host.js`, `tv: false` in the state) the phones are the screen. It starts by itself, and a TV can come or go at any time, also in the middle of a match.

- **Host phone:** the game's canvas moves from its hidden place into `#stage`, right under the pad (`controllers/index.js`, `shell.css`). It draws the latest state on each game update, even when the capture cap skips frames for guests.
- **Guests:** each guest gets the same WebRTC video a TV would get, in `#stage` under its pad (`web/c/ctrl.js`, `web/shared/video.js`). The connection starts when the game's view is loaded; menus need no video. Every guest is one more encoder on the host phone.
- **Picture:** the same number of pixels as the chosen quality, in the shape of the host phone (16:9 to 2.2:1, `pictureSize()`). `setLayout({width, height, phones})` of the view moves the HUD between L1 and R1 and lets the camera look a little lower, without loading the scene again. A phone with another shape crops the sides or the floor, never the health bars.
- **Sound:** only from the host phone (`phoneAudio`). The guests' phones would play it late and over each other.
- **Pad and menus:** `#console` gets the class `phones`, and each controller's `phones.css` draws the buttons as outlines with no fill; a pressed button is tinted while it is held. The menus are the TV's HTML (`menu-view.js`) with their own layout.
- **Joining:** the first page shows the QR code and the TV address; Invite players (screen `invite`) shows them large.
- **Paused:** nothing is drawn while paused, so a phone that connects then gets the last state drawn again (`repaints`).
- **Fairness:** the host sees the game directly and guests see it through the video, so guests see it slightly later. The **ms** button shows how much on their own screen.

## Bluetooth gamepads

A gamepad paired with the host phone is a player of its own, like a guest without a phone. The room limit stays four, with the host and the guests.

- **Native:** `Gamepads.java` (key and motion events of the activity) and `Gamepads.swift` (GameController) read them, because a WebView passes gamepads on only in some states. Both set `window.__gamepads = [{id, uid, name, x, y, b}]` on the host page and fire `gamepads` on every change. `b` uses the button numbers of the web's "standard" gamepad. Pairing happens in the phone's own Bluetooth settings.
- **Page:** `web/host/gamepads.js` turns them into players, menu commands and game input. In a desktop browser it reads `navigator.getGamepads()` instead, so `npm run dev` works with a gamepad on the PC.
- **Game buttons:** `pad` in `controllers/<game>/buttons.js` names the gamepad button for each button of the pad. In the duel the four strikes keep their places, R2 guards, R1 grabs, L1 is power and Start pauses.
- A button held while the screen changes does nothing until it is released, so the confirmation of the last menu is not a kick in the game.
- **Lost gamepad:** the match pauses like when a guest leaves. The same gamepad, or else any other, gets the seat back.
- **Vibration:** only for being hit, on that gamepad, with the patterns of the game's `haptics.js` (`rumble` on both bridges).

## Screen on a cable

When a TV or monitor is connected to the host phone (USB-C or Lightning to HDMI), the app opens `/tv?wired` on it instead of letting the system mirror the pad. Nobody has to open a browser, and the screen itself needs no Wi-Fi; guests still join over Wi-Fi or the phone's hotspot with the QR code.

- **Native:** `ExternalDisplay.java` (a `Presentation` per display, only while the app is on screen) and `ExternalDisplay.swift` (a scene with the external display role; on iOS 27 also a registered scene accessory). Both only open the page in a second WebView. Casting (AirPlay, Miracast) gives the same kind of display.
- **No video:** the page joins as a TV whose id starts with `wired-`. The host sends it `{t:'snap', s, e, p, h}` on every simulation step: the state, the sound events, the button presses for the latency overlay and the send time. `web/tv/wired.js` draws it with the game's `view.js` and plays `audio.js` there (`monitor: true`), so nothing is encoded.
- **Sound:** the app checks if the cable carries sound (an HDMI audio output: `SoundOutput.java`, `SoundOutput.swift`) and sets `window.__cableSound` on the host page, again whenever it changes. If it does, the wired page plays the sound. If not, the host page plays it on the phone's speaker (`phoneAudio` in `host.js`), also with the iPhone's silent switch on. A monitor that claims to have sound but has no speakers cannot be detected.
- **Loading:** the page answers every `state` with `{t:'view', key, failed}`; `key` is `<game>.<resolution>` once it can draw. While no connected screen can show the game, the host waits in `loading`, or holds the simulation if the cable went back in during a match.
- **Host load:** with only wired screens the host page builds no view and no stream (`releaseStreamView`). If a Wi-Fi TV joins too, both work, but the phone then renders the game twice.
- **Cable out** is a normal TV leaving: the match pauses, and can go on on the phones.
- Quality follows the page's own frame rate (`lowerQuality` / `raiseQuality`), measured against the screen's refresh rate, because some adapters only give 30 Hz.
- Samsung DeX takes the display for its own desktop; choose screen mirroring in its settings instead.

## Live FPS and latency overlay

Without a TV, the host's pad shows its own frame rate and render time, plus capture FPS and its cap when streaming. Each guest's pad shows `fps · video ms · btn ms` (the last press until it is on that screen). Auto graphics uses the host's measured render FPS, including in solo play. It reduces scene quality after sustained slow rendering and tries to raise it after a longer period with enough headroom.

The host pad has an **ms** button (host only, next to Pause). It toggles `S.stats`, which is saved in `localStorage` and sent in `state`. While it is on, the TV shows an overlay at the bottom with these rows:

| Row | Meaning |
|---|---|
| `FPS TV · phone · sim` | Video frames the TV displayed in the last second · frames the host rendered and the capture cap · simulation steps |
| `VIDEO phone→TV` | Time from the host finishing a frame until the TV displays it (capture, encode, Wi-Fi, decode and compositor). Average and maximum over the last second |
| `Pn ping` | Host to guest WebSocket round trip, every two seconds |
| `Pn btn→phone` | Guest sends an input until the host receives it (one way) |
| `Pn btn→TV` | Guest or host button press until the first frame that contains it is displayed on the TV. The last value and the average of the last 20 presses |

How it works:

- `web/shared/clock.js` syncs each guest and TV to the host's `performance.now()`, NTP-style, with `{t:'sync', c}` and the reply `{t:'sync', c, h}`. Of the last 12 samples it keeps the one with the lowest round trip. The error is at most half of that RTT; the overlay shows it as `clock sync ±n ms`.
- Guests add `ts` (send time) and `at` (time of the latest input change) to `{t:'in'}`, both on the host clock. Old hosts ignore them.
- The host records new button bits (presses, not holds) and attaches them to the next rendered frame's `{t:'vf', n, h, p}`. `h` is the render time and `p` is `[{n: player, at}]`.
- The TV reads the frame number from the video's code strip in `requestVideoFrameCallback`, converts `expectedDisplayTime` to host time and subtracts. Presses from frames the TV skipped are counted on the next displayed frame.
- Not included: the touchscreen's own delay before the browser gets the event, and the TV panel's processing after the browser composites the frame. To measure true glass-to-glass latency, film the phone and TV together with a slow-motion camera.
