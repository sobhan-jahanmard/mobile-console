# Football controls

The owner's controls document, checked against the code and improved. This file is the source of truth: when the code and this file differ, one of them is a bug.

![Attack](images/football-pad-attack.svg)
![Defence](images/football-pad-defend.svg)

## 1. The pad

Two thumbs only, always landscape.

| Part | Place | Colour | Attack label | Defence label |
|---|---|---|---|---|
| Move stick | left | slate | MOVE | MOVE |
| Top button | right cluster | blue `#285ca0` / `#6299dd` | THROUGH | GK RUSH |
| Left button | right cluster | red `#9d3a43` / `#db7a82` | SHOOT, FINESSE | STAND TACKLE |
| Right button | right cluster | yellow `#946122` / `#d8a65f` | CROSS, LOB | SLIDE TACKLE |
| Bottom button | right cluster | green `#28764f` / `#62b88a` | PASS | PRESS |
| Centre | right cluster | slate, yellow bolt | SPRINT | SPRINT |
| R3 stick | above the top button | purple `#644596` / `#b69ae3` | SKILL MOVES | PLAYER SWITCH |
| Pause | top centre | grey | Ⅱ | Ⅱ |

- The pictures are 420 × 250; phones are wider. Anchor the left group to the left edge and the right group to the right edge, and keep each group's own proportions. Don't stretch.
- Places, shapes and colours never change. Only the words change, without moving anything.
- Both sticks start where the thumb lands inside their area, so nobody has to look for the centre.
- A touch belongs to the button it started on until it ends, also when the thumb slides over a neighbour. There is a dead gap of at least 8 CSS px between areas, including between R3 and the top button.
- **Without a TV the match is between the thumbs, not behind them** (the owner's wish, 2026-12-23): left strip, match, right strip, nothing overlaps. The pad is solid as on a TV, only smaller.
  - Left strip: pause at the top, the move stick below. Right strip: R3 directly above the four buttons with sprint in the middle; at the top the host's `ms` button. The word of R3 stands above it.
  - Sizes: cluster 130 px, move stick 115 px, R3 53 px, no button thinner than 44 px, the 8 px gaps stay. A tablet gets them 1.2 times bigger. The strips are as narrow as that allows (126 + 141 px on a plain phone) and the match gets the rest: 68% of 844 × 390, 71% of 932 × 430.
  - iPhones report the same safe inset on both sides, so both strips keep clear of the Dynamic Island or notch and turning the phone round changes nothing: 70% on 932 × 430 with an island, 61% on 844 × 390 with a notch.
  - The touch areas fill the strips and 12 px of the match beside them. The stick starts where the thumb lands; its drawing never leaves the strip.
  - One place for all of this: `controllers/columns.js`, switched on by `"columns": true` in the game's manifest.
- Persian labels too. Every word has `fa` and `en`.

## 2. Three rules that decide everything

1. **Nothing waits to see whether another tap comes.** An action starts at once, and a second or third tap *changes* it while the leg is still swinging. The wind-up of the animation is the waiting time.
2. **Power counts from the moment the finger lands.** Released before the hold threshold: a tap, with power chosen by the game from the distance. Held longer: the player's own power. There is no dead time between the two.
3. **A gesture keeps the mode it started in.** A shot that was being loaded when the ball was lost is dropped. It never turns into a tackle.

## 3. With the ball

| Button | Tap | Double tap | Triple tap | Hold | Swipe up | Swipe down |
|---|---|---|---|---|---|---|
| Pass | short pass | pass and run | | power | pass and run | |
| Through | ground through ball | lofted through ball | | power | lofted through ball | |
| Shoot | shot | low driven shot | finesse shot | power | finesse shot | chip |
| Cross | cross | low cross | | power | high lofted cross | low driven cross |
| Sprint | on / off | knock-on, sprint stays on | | sprint while held | | |

- **Hold, then swipe before letting go** gives the swipe's kick with the loaded power: a finesse shot with exact power is one movement.
- The swipes are the main way and the multi-taps the second one. The guide teaches the swipes first.
- Aim: the move stick. Without it, the way the player faces.

When each action becomes final (60 steps a second, all in one table in the code):

| Action | Starts | The ball leaves | What a later tap does |
|---|---|---|---|
| Pass | on release | after about 6 steps | The second tap does not touch the ball: it sends the passer running, also when the ball has already left |
| Through | on release | about 11 steps | second tap: lofted |
| Cross | on release | about 12 steps | second tap: low |
| Shot | on release | about 12 steps | second tap: low driven, and the swing waits once more, for a third tap: finesse |

A single tap never pays for the triple tap: the swing gets longer only after the second tap came.

## 4. Without the ball

| Button | Tap | Double tap | Hold |
|---|---|---|---|
| Press | press the man on the ball for 1.5 s | a second man presses too | press while held; after a double tap both do |
| GK rush | the keeper comes out for 1.5 s | | he stays out while held |
| Stand tackle | standing tackle | shoulder challenge | contain: stay between the man and the goal |
| Slide tackle | slide | | |
| Sprint | on / off | | sprint while held |

- Press, GK rush and slide start **on touch-down**.
- Stand tackle: containing starts on touch-down, because it costs nothing. Let go before the hold threshold: tackle. That way neither one is delayed.
- A second tap turns a standing tackle into a shoulder challenge during the lunge.
- Loose ball in reach: the red button pokes or clears it. High ball: shoot is a header or volley, pass a headed pass.

## 5. Pass and run

1. The passer passes and starts a run. Control goes to the receiver.
2. The runner looks for the best free space ahead, goes around other players, holds his run on the line of the last defender until the ball is played, and stays a preferred target.
3. The run ends when: 3 s have passed, the ball is lost, he is offside for longer than 0.7 s, there is no space left, or he gets the ball.
4. The next pass or through ball with the stick roughly towards him goes to him, so a one-two is two taps.

## 6. R3 with the ball: skill moves

Directions are relative to **the way the player faces**, in eight sectors with some overlap, so a thumb on the border doesn't flicker.

| Input | Move | Skill stars |
|---|---|---|
| Left / right | ball roll | 1 |
| Tap in the middle | fake shot | 1 |
| Hold | close control while held | 1 |
| Back | drag back | 2 |
| Diagonal forward | body feint | 2 |
| Diagonal back | step-over | 2 |
| Forward | heel to heel | 3 |
| Half circle | roulette | 3 |
| Left then right, or right then left | elastico (already in the game) | 4 |
| Back, then forward | rainbow flick | 4 |
| Full circle | spin | 5 |

- **Longer gestures begin like shorter ones.** A flick counts when the stick comes back to the middle or rests at the edge for 80 ms. The move it starts may still change into the longer one during its first 10 steps (drag back → rainbow, ball roll → elastico, half circle → full circle). Moves that share a beginning must share their first frames, so that the change is not visible.
- Too few stars: the nearest simpler move plays. More stars and dribbling: faster, tighter, harder to read.
- Against spamming: each move costs stamina, there is a short rest between moves, and the same move again soon fools defenders less and loses the ball more easily.
- The right thumb does skills **and** buttons. A button pressed in the last 12 steps of a move is kept and played as the move ends.

## 7. R3 without the ball: choosing a player

- R3 is a **button and a stick** here: press it for the most useful man, push it for the man in that direction.
- Directions are relative to **the screen**.
- A flick picks from a cone of about ±50°. Nobody in it: the nearest to that direction, up to 80° away. Score = direction, then distance, then how useful he is (between ball and goal, close to the man on the ball or a free runner). The present player and the keeper don't count.
- Press: the most useful defender. A second press within a second: the next best. Holding means nothing here, so a slow press (up to 600 ms) still counts, and so does a thumb that rolls a little (below the 35% where a direction starts).
- One change per flick; the stick has to come back to the middle first. The ring and the arrow move in the same step.
- The new player keeps running the way he was going until the move stick changes by more than 30° or 250 ms pass. Otherwise every change makes him jerk.
- When possession changes while R3 is held, it does nothing until it was back in the middle.

## 8. Sprint

- The first tap switches it at once. A second tap within the multi-tap time is a knock-on and leaves sprint **on**.
- Held longer than the hold threshold: off on release, whatever it was before.
- It switches itself off when the move stick has been in the middle for 0.4 s and at every restart.
- A glowing ring shows it, on the pad and under the player.
- Stamina: sprinting and skills use it, walking brings it back slowly, half-time brings back a part. Tired: lower top speed and slower start, never a sudden stop. Sprinting makes touches longer, so the ball is easier to take.
- The old "pull the stick far out to sprint" goes away: with a toggle it would only switch by accident.

## 9. Mode

| Situation | Mode |
|---|---|
| My team has the ball, or my pass or shot is on its way | attack |
| The other team has it under control for 150 ms | defence |
| Loose | stays as it was |
| Restart for me | attack, with the words of the restart |

The host decides and tells the pad. The pad sends the mode with every gesture. The words change at once, but a button being pressed keeps its word until it is released.

## 10. Restarts (missing in the first document, needed for 11 against 11)

| Restart | Controls |
|---|---|
| Throw-in, goal kick, free kick, corner | stick aims, pass = short, cross = long, shoot = direct shot from a free kick. R3 left/right bends the kick |
| Keeper holds the ball | pass = roll or throw, cross = long kick, through = quick long throw |
| Penalty, taking | stick aims, shoot loads the power |
| Penalty, saving | the move stick picks the side, shoot dives |

Nobody waits for a restart: it is taken automatically after 6 s. A quick restart is possible at once.

## 11. Gesture recognition

One module, no DOM, no game code, time passed in as an argument, so tests can play it at any speed. The phone pads use it, and the host uses the same module for Bluetooth gamepads.

| Setting | Start value |
|---|---|
| Multi-tap: from release to the next touch | 180 ms |
| Hold | 250 ms |
| R3 as a button without the ball | up to 600 ms |
| Swipe distance | 20 CSS px on a phone 390 px high, scaled with the pad's height, limits 16 to 34 |
| Swipe directions | 8, only up and down are used now |
| Stick dead zone | 15% |
| Stick counts as pushed | 35%, back in the middle below 25% |
| Sequence time | 400 ms |
| Rest at the edge = flick | 80 ms |
| Circle | half from 150°, full from 300° |

- Everything is in one settings object.
- Cancelled or lost touch, page hidden, lost connection, pause: the gesture is dropped, no kick, no sprint left hanging.
- Moving more than the swipe distance ends the tap. A stick that left its middle never gives a middle tap.

## 12. On the way to the game

- Today a message has only `x`, `y` and eight button bits (`& 0xff` in `host.js`), and `ctrl.js` repeats the last one every 200 ms. Add what is missing without changing it for Kombat: the second stick, the held buttons, and a list of recognised gestures. Each gesture has a **number**, so a repeated or late message never plays twice, and several in one step are all played.
- Recognised on the phone, so a slow network delays a double tap but never breaks it.
- The start of a hold is sent at once: the power bar and the defensive buttons depend on it.
- All ways must carry it: the host's own pad, a guest's phone, the online data channel, a Bluetooth gamepad.
- The host checks every value. A guest's message is never trusted.

## 13. Bluetooth gamepad

| Pad | Gamepad |
|---|---|
| Bottom, left, top, right | the same four places (A, X, Y, B) |
| Sprint | R2 |
| R3 | right stick, pressing it is the middle tap |
| Swipe up / down | hold R1 / L1 with the button |

Neither app reads the right stick today: `Gamepads.java` and `Gamepads.swift` send only the left one. This is a change in both, in the same commit, together with `gamepads.js`.

## 14. Feedback

- Power bar over the player and on the button being held. It has a sweet spot; above it a shot rises.
- Press: the button lights up at once, before any answer from the host.
- Vibration: a different short pattern for each kick, a long one for a goal, a hard one for a tackle on you.
- Power depends on a curve (one setting), the player's skill, how he stands to the ball, his speed and which way the ball is coming. The bar never lies: what changes is accuracy.
