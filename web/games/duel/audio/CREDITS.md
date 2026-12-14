# Duel audio credits

Every file in this folder comes from CC0 (public domain) sources or was synthesized with ffmpeg.
Attribution is not required by CC0, but the sources are listed here for reference.

## Sources

| Key | Pack / page | Author | License |
|-----|-------------|--------|---------|
| KF  | Voiceover Pack: Fighter, https://kenney.nl/assets/voiceover-pack-fighter | Kenney | CC0 (License.txt in the zip) |
| KI  | Impact Sounds, https://kenney.nl/assets/impact-sounds | Kenney | CC0 |
| KR  | RPG Audio, https://kenney.nl/assets/rpg-audio | Kenney | CC0 |
| KU  | Interface Sounds, https://kenney.nl/assets/interface-sounds | Kenney | CC0 |
| SW  | Swishes Sound Pack, https://opengameart.org/content/swishes-sound-pack | artisticdude | CC0 |
| SN  | 10 Impact/Shield Blocks, https://opengameart.org/content/10-impactshield-blocks | StarNinjas | CC0 |
| CB  | 150 Combat Sound Effects, https://opengameart.org/content/150-combat-sound-effects | untamedpixels (compilation; its LICENSES.txt lists every file as CC0). The `_s01` files come from CoMiGo "Bleeps and Bloops", `_s04` from Kenney "Sci-fi Sounds", and `_s06` from lentikula "Basic Spell Impacts". | CC0 |
| FS  | Fire Staff Sound Effects, https://opengameart.org/content/fire-staff-sound-effects | LEGIT Audio | CC0 |
| FZ  | Freeze Spell, https://opengameart.org/content/freeze-spell-0 | artisticdude | CC0 |
| IS  | Ice Breaking/Shattering, https://opengameart.org/content/ice-breakingshattering | IgnasD | CC0 |
| FK  | "Random Video Game Vocals", https://freesound.org/people/pyro13djt/sounds/338223/ (HQ preview MP3) | pyro13djt | CC0 |
| FX  | "VG Voice - Announcer", https://freesound.org/people/marlonnnnnn/sounds/319141/ (HQ preview MP3) | marlonnnnnn | CC0 |
| MF  | Determined Pursuit (Epic Orchestra Loop), https://opengameart.org/content/determined-pursuit-epic-orchestra-loop | Emma_MA | CC0 |
| MM  | Evil Temple Ambiance Loop, https://opengameart.org/content/evil-temple-ambiance-loop | Brandon Morris | Offered as CC0 or OGA-BY 3.0; used here under CC0 |

## Common processing

- **SFX** (mono, 44.1 kHz, MP3 CBR 112 kbps): each input was resampled with soxr and downmixed by averaging channels. Layers were then mixed and the listed filters applied. Leading silence was trimmed (-55 dB, 2 ms kept) and so was trailing silence, followed by a short fade-out. Loudness was normalized to -14 LUFS, capped by a -1 dBFS peak ceiling (up to 3 dB of limiting allowed, 6 dB for the blocks). An `alimiter` set at -1.5 dBFS keeps the true peak at or below about -1 dBFS. The UI sounds are set lower, at -18 LUFS with no extra limiting.
- **Announcer** (mono, 44.1 kHz, MP3 CBR 128 kbps): the CC0 Freesound recordings were denoised with `afftdn`. Leading silence was trimmed with 30 ms kept. Each line was pitched down about 2.4 semitones with tempo and formants preserved (`rubberband=pitch=0.87:formant=preserved`). EQ: +3 dB at 140 Hz, -2 dB at 350 Hz and +2.5 dB at 3.2 kHz. Compression: 3.5:1 at -20 dB. A large-hall tail was blended in about 15 dB under the dry signal by convolving with a synthetic impulse response (`afir`). That IR is decaying pink noise generated in ffmpeg, about 1.7 s long, lowpassed at 4.5 kHz with 25 ms pre-delay. Loudness was normalized to -14 LUFS with a -1 dBFS peak ceiling.
- **Music** (stereo, 44.1 kHz): normalized to about -14 LUFS (measured -14.4 LUFS after MP3 encoding).

## Per file

| Output | Source | Original file(s) | Processing |
|--------|--------|------------------|------------|
| whoosh_light_1.mp3 | SW + synth | swish-10.wav | Highpass 180 Hz. A synthesized 0.20 s band-limited pink-noise "air" layer is mixed in at -11 dB, then light compression. |
| whoosh_light_2.mp3 | SW + synth | swish-12.wav | Same as above, pitched about 1 semitone down with asetrate. |
| whoosh_light_3.mp3 | SW + synth | swish-13.wav | Same as above, pitched about 1 semitone up. |
| whoosh_heavy_1.mp3 | SW + synth | swish-7.wav | Slowed and deepened (asetrate x0.76), highpass 90 Hz. A synthesized 0.34 s brown-noise whoosh layer is mixed in at -5 dB, then compression. |
| whoosh_heavy_2.mp3 | SW + synth | swish-9.wav | Same as above with asetrate x0.72. |
| hit_light_1.mp3 | KI | impactPunch_medium_000.ogg + impactGeneric_light_000.ogg | The punch body plus a crack layer (highpass 1.2 kHz, -5 dB). Fast compression and a tanh soft clip; 0.4 s maximum length. |
| hit_light_2.mp3 | KI | impactPunch_medium_001.ogg + impactGeneric_light_002.ogg | Same as hit_light_1. |
| hit_light_3.mp3 | KI | impactPunch_medium_003.ogg + impactGeneric_light_004.ogg | Same as hit_light_1. |
| hit_heavy_1.mp3 | KI + SN + CB | impactPunch_heavy_000.ogg + impact.10.ogg + low_frequency_explosion_001 (s04) | Heavy punch, plus a cardboard crack (highpass 700 Hz, -7 dB), plus a sub-boom (lowpass 160 Hz, -10 dB). Compression and a soft clip; 0.6 s. |
| hit_heavy_2.mp3 | KI + SN + CB | impactPunch_heavy_002.ogg + impact.8.ogg + low_frequency_explosion_001 | Same as hit_heavy_1. |
| hit_heavy_3.mp3 | KI + SN + CB | impactPunch_heavy_004.ogg + impact.2.ogg + low_frequency_explosion_001 | Same as hit_heavy_1. |
| block_1.mp3 | SN + KI | impact.6.ogg + impactSoft_medium_000.ogg + impactPlate_light_000.ogg | Cardboard "shield block" impact, plus soft body (-6 dB), plus a faint plate ring (-16 dB, highpass 800 Hz). Compression; 0.45 s. |
| block_2.mp3 | SN + KI | impact.3.ogg + impactSoft_medium_002.ogg + impactPlate_light_000.ogg | Same as block_1. |
| bodyfall_1.mp3 | KI + KR + CB | impactSoft_heavy_000.ogg + impactSoft_medium_001.ogg (+150 ms bounce) + cloth1.ogg + low_frequency_explosion_001 | Heavy thud, a bounce 150 ms later, cloth, and floor rumble (lowpass 120 Hz). Compression; 0.9 s maximum. |
| bodyfall_2.mp3 | KI + KR + CB | impactSoft_heavy_002.ogg + impactSoft_medium_003.ogg (+120 ms) + dropLeather.ogg + low_frequency_explosion_001 | Same as bodyfall_1. |
| land.mp3 | KI | impactSoft_medium_000.ogg + footstep_concrete_001.ogg | Mixed (footstep at -6 dB), highpass 45 Hz. |
| jump.mp3 | KR + SW | cloth2.ogg + swish-2.wav | Cloth rustle plus a quiet swish (-9 dB), highpass 150 Hz. |
| throw_grab.mp3 | KR + KI | cloth4.ogg + impactSoft_medium_002.ogg + clothBelt.ogg | Cloth grab, plus a soft thud (-3 dB), plus a belt rattle (-10 dB, +40 ms). Compression. |
| fire_cast.mp3 | FS | LEGIT_FIR_Fire_Staff 1-Audio.wav | First 1.3 s, highpass 60 Hz, 0.3 s fade-out. |
| fire_impact.mp3 | CB + KI | Fire Spell Impact 4_s06.wav + impactPunch_heavy_001.ogg | Leading silence trimmed, punch body at -6 dB. Compression; 1.2 s. |
| fire_whoosh.mp3 | FS | LEGIT_FIR_Fire_Staff 2-Audio.wav | Segment 0.7-2.5 s (a flame swell into a burst), 0.25 s fade-in, 0.35 s fade-out. |
| ice_cast.mp3 | FZ | freeze.wav | Segment 0.3-2.0 s, highpass 120 Hz, fades. |
| ice_shatter.mp3 | CB + IS | Ice Spell Impact 4_s06.wav + LedasLuzta33.ogg + BreakGlass_02_s01.wav | Layered (shatter at -3 dB, glass at -6 dB), compression; 1.3 s. |
| ult_charge.mp3 | CB + FS + synth | explosion_crunch_001 (s04), reversed + LEGIT_FIR_Fire_Staff 2 (0.2-1.32 s) | A reversed explosion swell, plus a **synthesized** rising sub sine sweep (45 to about 200 Hz, -4 dB), plus a **synthesized** white-noise riser (-14 dB), plus fire crackle (-6 dB). About 1.1 s, ending on its peak. |
| ult_impact.mp3 | CB + KI | explosion_crunch_001 + low_frequency_explosion_000 (s04) + impactPunch_heavy_000.ogg + Fire Spell Impact 1_s06.wav (from 0.42 s) | Layered boom (punch at -3 dB, fire at -8 dB). Compression and a soft clip; 2.0 s with a 0.6 s fade. |
| ui_move.mp3 | KU | select_001.ogg | Normalized only (-18 LUFS / -1 dBFS). |
| ui_ok.mp3 | KU | confirmation_001.ogg | Normalized only. |
| ui_back.mp3 | KU | back_002.ogg | Normalized only. |
| ann_round1.mp3 | KF | round_1.ogg | Announcer chain (see above). |
| ann_round2.mp3 | KF | round_2.ogg | Announcer chain. |
| ann_round3.mp3 | KF | round_3.ogg | Announcer chain. |
| ann_final_round.mp3 | KF | final_round.ogg | Announcer chain. |
| ann_fight.mp3 | KF | fight.ogg | Announcer chain. |
| ann_flawless.mp3 | KF | flawless_victory.ogg | Announcer chain. |
| ann_wins.mp3 | KF | winner.ogg | Announcer chain. |
| ann_time.mp3 | KF | time.ogg ("Time!") | Announcer chain. |
| ann_ko.mp3 | FK | 338223 preview, segment 7.70-9.00 s ("K.O.") | Denoise, then the announcer chain. |
| ann_finisher.mp3 | FX | 319141 preview, segment 14.55-15.27 s ("Excellent") | Denoise, then the announcer chain. |
| music_fight.mp3 | MF | determined_pursuit_loop.wav (108.000 s, author-made loop) | -1.2 dB to -14 LUFS, 10 ms fades at both ends. Full length kept as the loop. 160 kbps stereo. |
| music_menu.mp3 | MM | evil_temple.ogg (84.000 s loop) | Made seamless by folding the last 2 s back over the first 2 s with an equal-power crossfade, so the output is 82.000 s and sample-continuous across the seam. No edge fades were needed. +6 dB, limiter at -1.5 dBFS, about -14 LUFS. 128 kbps stereo. |

## Looping note

MP3 adds encoder delay (`start_time` 0.025057 s, which is 1105 samples) and end padding. Browsers that honor the LAME/Xing gapless header remove both. If a decoder does not, set the Web Audio source's `loopStart` to 0.025057 and `loopEnd` to 0.025057 + 108.000 (fight) or 0.025057 + 82.000 (menu).
