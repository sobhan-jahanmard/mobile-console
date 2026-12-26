# Duel audio credits

Every file in this folder comes from CC0 (public domain) sources or was synthesized with ffmpeg.
Attribution is not required by CC0, but the sources are listed here for reference.

## Sources

| Key | Pack / page | Author | License |
|-----|-------------|--------|---------|
| KF  | Voiceover Pack: Fighter, https://kenney.nl/assets/voiceover-pack-fighter | Kenney | CC0 (License.txt in the zip) |
| KI  | Impact Sounds, https://kenney.nl/assets/impact-sounds | Kenney | CC0 |
| KR  | RPG Audio, https://kenney.nl/assets/rpg-audio | Kenney | CC0 |
| SW  | Swishes Sound Pack, https://opengameart.org/content/swishes-sound-pack | artisticdude | CC0 |
| SN  | 10 Impact/Shield Blocks, https://opengameart.org/content/10-impactshield-blocks | StarNinjas | CC0 |
| CB  | 150 Combat Sound Effects, https://opengameart.org/content/150-combat-sound-effects | untamedpixels (compilation; its LICENSES.txt lists every file as CC0). The `_s01` files come from CoMiGo "Bleeps and Bloops", `_s04` from Kenney "Sci-fi Sounds", and `_s06` from lentikula "Basic Spell Impacts". | CC0 |
| FS  | Fire Staff Sound Effects, https://opengameart.org/content/fire-staff-sound-effects | LEGIT Audio | CC0 |
| FZ  | Freeze Spell, https://opengameart.org/content/freeze-spell-0 | artisticdude | CC0 |
| IS  | Ice Breaking/Shattering, https://opengameart.org/content/ice-breakingshattering | IgnasD | CC0 |
| FK  | "Random Video Game Vocals", https://freesound.org/people/pyro13djt/sounds/338223/ (HQ preview MP3) | pyro13djt | CC0 |
| FX  | "VG Voice - Announcer", https://freesound.org/people/marlonnnnnn/sounds/319141/ (HQ preview MP3) | marlonnnnnn | CC0 |
| MF  | Determined Pursuit (Epic Orchestra Loop), https://opengameart.org/content/determined-pursuit-epic-orchestra-loop | Emma_MA | CC0 |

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

## Looping note

MP3 adds encoder delay (`start_time` 0.025057 s, which is 1105 samples) and end padding. Browsers that honor the LAME/Xing gapless header remove both. If a decoder does not, set the Web Audio source's `loopStart` to 0.025057 and `loopEnd` to 0.025057 + 108.000 (fight) or 0.025057 + 82.000 (menu).

## Hit, block and body-fall sounds (since 2026-12-19)

The cinematic replacements of hit_light_1-5, hit_heavy_1-5, block_1-2 and bodyfall_1-2. The older files with those names are gone.

Every source below is CC0 (public domain). I checked each license on the source page on 2026-12-19; for the OpenGameArt Thwack pack it is also in the zip's LICENSE.txt. Attribution is not required, but the sources are listed for reference.
Freesound files are the site's public "HQ preview" MP3s (about 128 kbps), the same kind of file used for FK and FX. Downloading the original WAVs needs a login.

### Sources (new keys)

| Key | Pack / page | Author | License |
|-----|-------------|--------|---------|
| IN  | 37 hits/punches, https://opengameart.org/content/37-hitspunches (independent_nu_ljudbank-hits_and_punches.7z) | Independent.nu | CC0 |
| QP  | Punch, https://opengameart.org/content/punch (qubodupPunch.7z) | qubodup | CC0 |
| QI  | Impact, https://opengameart.org/content/impact (qubodupImpact.7z) | qubodup | CC0 |
| TW  | Thwack Sounds, https://opengameart.org/content/thwack-sounds (thwack-1.0.zip) | AntumDeluge (Jordan Irwin) | CC0 (LICENSE.txt in the zip) |
| F503277 | "Face Punch, Body Impact, 4x", https://freesound.org/people/Kinoton/sounds/503277/ | Kinoton | CC0 |
| F586841 | "Power Kick, Body Impact, 7x", https://freesound.org/people/Kinoton/sounds/586841/ | Kinoton | CC0 |
| F348243 | "PUNCH-BOXING-02.wav", https://freesound.org/people/newagesoup/sounds/348243/ | newagesoup | CC0 |
| F348245 | "PUNCH-BOXING-06-REVERB.wav", https://freesound.org/people/newagesoup/sounds/348245/ | newagesoup | CC0 |
| F460509 | "Hitting in a Face", https://freesound.org/people/florianreichelt/sounds/460509/ | florianreichelt | CC0 |
| F390462 | "Punch in the face", https://freesound.org/people/Huminaatio/sounds/390462/ | Huminaatio | CC0 |
| F779805 | "Meaty Damage Impact", https://freesound.org/people/modusmogulus/sounds/779805/ | modusmogulus | CC0 |
| F211621 | "Tearing Sinews, Breaking Bones", https://freesound.org/people/qubodup/sounds/211621/ | qubodup | CC0 |
| F215140 | "Bones Cracking", https://freesound.org/people/Firestorm002/sounds/215140/ | Firestorm002 | CC0 |
| F355052 | "Bone Crunch.wav", https://freesound.org/people/GreatNate98/sounds/355052/ | GreatNate98 | CC0 |
| F392883 | "Hard Candy / Bone Crunch", https://freesound.org/people/clif_creates/sounds/392883/ | clif_creates | CC0 |
| F574752 | "Bone Breaks (celery snaps)", https://freesound.org/people/ericnorcross81/sounds/574752/ | ericnorcross81 | CC0 |
| F697829 | "SKULLCRUSH", https://freesound.org/people/magnuswaker/sounds/697829/ | magnuswaker | CC0 |
| F441593 | "Deep Impact", https://freesound.org/people/Poligonstudio/sounds/441593/ | Poligonstudio | CC0 |
| F559529 | "Cinematic Boom", https://freesound.org/people/Rizzard/sounds/559529/ | Rizzard | CC0 |
| F430978 | "Low impact.wav", https://freesound.org/people/AudioPapkin/sounds/430978/ | AudioPapkin | CC0 |
| F879268 | "Heavy Slam Impact", https://freesound.org/people/Qvantor/sounds/879268/ | Qvantor | CC0 |
| F208791 | "Punch Sounds", https://freesound.org/people/uEffects/sounds/208791/ | uEffects | CC0 |
| F545179 | "Boxing - Sounds of Block", https://freesound.org/people/Mateusz_Chenc/sounds/545179/ | Mateusz_Chenc | CC0 |
| F464499 | "Punch/Kick Being Blocked 2", https://freesound.org/people/elynch0901/sounds/464499/ | elynch0901 | CC0 |
| F321810 | "Blocking Arm With Hand", https://freesound.org/people/mmasonghi/sounds/321810/ | mmasonghi | CC0 |
| F504626 | "BODY FALL - V HVY - DIRT", https://freesound.org/people/leonelmail/sounds/504626/ | leonelmail | CC0 |
| F417994 | "Body fall.wav", https://freesound.org/people/DylanTheFish/sounds/417994/ | DylanTheFish | CC0 |
| F128103 | "Wooden Floor Body Slams", https://freesound.org/people/Project_Trident/sounds/128103/ | Project_Trident | CC0 |
| F82027  | "Body Fall Over.wav", https://freesound.org/people/raubana/sounds/82027/ | raubana | CC0 |

Freesound preview file names are `<id>_<userid>-hq.mp3`; for example, 503277 is `503277_2247456-hq.mp3`.

### Common processing (these 14 files)

- **Layers**: each input was decoded at 44.1 kHz with soxr and downmixed to mono by averaging the channels. Then the segment listed below was cut out. Each layer starts right at its main transient: the loudest point in its first 0.35 s is found, and the cut goes back to where the 1 ms envelope is 24 dB under it, keeping 1 ms with a 1 ms fade-in. Every layer gets a 30 ms fade at its end. Layers are peak-normalized, then given the gain listed. "Shortened" means an exponential amplitude envelope: hold H ms, then decay with time constant D ms.
- **Bus by type**:
  - Light: highpass 75 Hz (4th order), +2 dB at 1.2 kHz, +2 dB at 4 kHz.
  - Heavy: highpass 30 Hz, +2 dB low shelf at 90 Hz.
  - Block: highpass 120 Hz (4th order), -2 dB at 300 Hz, lowpass 6 kHz (a muted, thinner sound than a clean hit).
  - Bodyfall: highpass 35 Hz.
  - Then for all: compression at 6:1 with a -20 dB threshold, 1 ms attack and 80 ms release. Then a tanh soft clip; the drive is 3.5 for light, 2.8 for heavy and 2.5 for block and bodyfall, unless the row says otherwise.
- **Space**: each type is convolved with a synthetic impulse response (decaying band-limited noise, made in numpy, `afir`-style) and the result blended under the dry signal.
  - Light: a 0.35 s room (70 ms decay, 6 ms pre-delay), 17 dB under.
  - Heavy: a 1.0 s hall (lowpass 4.5 kHz, 220 ms decay, 18 ms pre-delay), 11 dB under, which gives the short cinematic tail.
  - Block: the same room as light, 19 dB under.
  - Bodyfall: a 0.8 s stone room (140 ms decay, 10 ms pre-delay), 13 dB under.
- **Trims and fades**: leading silence trimmed (-55 dB, 2 ms kept; every file reaches -6 dB of its peak within 1.5 ms). Trailing silence trimmed, then a length cap: light 0.38 s, block 0.40 s, heavy 0.85 s, bodyfall 0.95 s. Then a fade-out (60 ms for light and block, 140 ms for heavy and bodyfall).
- **Loudness** (as in the existing SFX spec): normalized to -14 LUFS, capped by a -1 dBFS peak ceiling (up to 3 dB of limiting allowed, 6 dB for the blocks).
  - `alimiter` at -1.5 dBFS, lowered automatically until the decoded MP3's true peak is at or below about -0.9 dBFS.
  - The loudness was re-measured on the decoded MP3 and the gain corrected.
  - Loudness is BS.1770 K-weighted. A sound shorter than 400 ms is measured as one block, so ffmpeg's `ebur128` shows -70 for those.
- **Encode**: MP3 CBR 112 kbps, mono, 44.1 kHz.

### Per file

| Output | Source | Original file(s) | Processing |
|--------|--------|------------------|------------|
| hit_light_1.mp3 | F503277 + IN + TW | 503277 punch 1 (segment from 0.30 s) + hit12.mp3.flac + thwack-04.wav | Kinoton face punch as the flesh body (shortened H70/D60). Crack from hit12, highpass 1.2 kHz, -6 dB, shortened H40/D40. A thwack slap tick, highpass 2.5 kHz, -13 dB, H20/D30. |
| hit_light_2.mp3 | F460509 + F574752 + IN | 460509 hit 1 (from 0.36 s) + 574752 snap 1 (from 0.34 s) + hit25.mp3.flac | Face hit body, +2 dB at 180 Hz, H60/D60. Celery bone snap, highpass 1.2 kHz, -9 dB, H12/D25. Dense punch body from hit25, -3 dB, H60/D60. |
| hit_light_3.mp3 | F390462 + IN | 390462 (whole) + hit10.mp3.flac | Face punch, -3 dB at 400 Hz, H70/D60. Crack from hit10, highpass 1 kHz, -6 dB, H40/D50. Soft-clip drive 5. |
| hit_light_4.mp3 | IN + QP + F392883 | hit21.mp3.flac + qubodupPunch01.flac + 392883 crunch (from 0.14 s) | Thick punch body from hit21 (H80/D60), plus a second punch at -3 dB. A hard-candy bone-crunch crack, highpass 1.5 kHz, -9 dB, H15/D25. Soft-clip drive 5. |
| hit_light_5.mp3 | F779805 + IN + F215140 | 779805 (whole) + hit14.mp3.flac + 215140 crack 1 (from 0.38 s) | Meaty impact, +2 dB at 250 Hz, H70/D60. hit14 as the mid smack, highpass 300 Hz, -4 dB. Bone-crack tick, highpass 2 kHz, -12 dB, H10/D20. |
| hit_heavy_1.mp3 | F586841 + F574752 + F441593 | 586841 kick 2 (from 2.54 s) + 574752 snap 2 (from 1.23 s) + 441593 boom (from 0.05 s) | Kinoton power kick, +3 dB at 120 Hz. Bone snap, highpass 1.2 kHz, -7 dB, H30/D40. Sub boom, lowpass 150 Hz, -2 dB, H200/D180. Hall tail. Soft-clip drive 4. |
| hit_heavy_2.mp3 | F348245 + F211621 + F879268 | PUNCH-BOXING-06-REVERB (whole start) + 211621 bone break (from 0.95 s) + 879268 (whole) | Boxing punch with its own reverb. Sinew and bone crunch, highpass 1.5 kHz, -9 dB, H25/D35. Heavy-slam sub, lowpass 140 Hz, -3 dB. Hall tail. |
| hit_heavy_3.mp3 | IN + QI + F355052 + F559529 | hit24.mp3.flac + qubodupImpactStone.flac + 355052 crunch (from 0.16 s) + 559529 boom | Big punch from hit24. A stone thud, pitched down (x0.85), -6 dB, for weight. Bone crunch, highpass 1.5 kHz, -10 dB, H40/D60. Cinematic boom, lowpass 160 Hz, -3 dB, H250/D200. Hall tail. |
| hit_heavy_4.mp3 | F586841 + F503277 + F211621 + F430978 | 586841 kick 4 (from 6.54 s) + 503277 punch 3 (from 3.45 s) + 211621 bone break (from 2.06 s) + 430978 | Second power-kick take. A face punch, pitched down (x0.85), -4 dB, as flesh. Bone break, highpass 800 Hz, -8 dB, H40/D50. Low impact, lowpass 120 Hz, -4 dB, H150/D200. Hall tail. |
| hit_heavy_5.mp3 | F348243 + IN + F697829 + F208791 | PUNCH-BOXING-02 + hit34.mp3.flac + SKULLCRUSH (from 0.12 s, cut at its main crunch) + 208791 punch 1 (from 0.43 s) | Boxing punch, plus hit34 at -5 dB. Skull crunch, highpass 1 kHz, -9 dB, H60/D80. A sub punch, lowpass 200 Hz, -3 dB. Hall tail. Soft-clip drive 4. |
| block_1.mp3 | F545179 + QI + TW | 545179 block 1 (from 0.15 s) + qubodupImpactWood.flac + thwack-02.wav | Boxing block, highpass 110 Hz, +2 dB at 900 Hz. A muted wood crack, lowpass 2.5 kHz, -10 dB. A thwack thud at -8 dB. Block bus and small room. |
| block_2.mp3 | F464499 + F321810 + TW | 464499 (from 0.18 s) + 321810 (from 0.05 s) + thwack-06.wav | Punch or kick being blocked, highpass 110 Hz. Arm block with the hand, highpass 200 Hz, -4 dB. A thwack, lowpass 3 kHz, -10 dB. Block bus and small room. |
| bodyfall_1.mp3 | F504626 + QI + F441593 + F82027 | 504626 (0.40 to 0.82 s) + qubodupImpactStone.flac + 441593 second hit (from 0.44 s) + 82027 (+160 ms) | A very heavy body fall, a stone impact at -5 dB, and a floor rumble (lowpass 120 Hz, -4 dB, H200/D150). A body-roll bounce 160 ms later, -9 dB. Stone room. Soft-clip drive 3.5. |
| bodyfall_2.mp3 | F128103 + F417994 + F879268 + QI | 128103 slam 2 (from 9.98 s) + 417994 (from 0.40 s, with its own bounce about 0.3 s later) + 879268 + qubodupImpactStone.flac | Body slam on a floor, plus a body fall at -3 dB, a heavy-slam sub (lowpass 120 Hz, -4 dB) and a stone impact pitched down (x0.8, -8 dB). Stone room. |

#### Measured (decoded MP3)

| File | Length | LUFS | True peak | Size |
|------|--------|------|-----------|------|
| hit_light_1 | 0.376 s | -14.3 | -1.6 dBFS | 6.3 KB |
| hit_light_2 | 0.369 s | -14.6 | -1.0 dBFS | 6.3 KB |
| hit_light_3 | 0.375 s | -15.2 | -1.1 dBFS | 6.3 KB |
| hit_light_4 | 0.380 s | -14.1 | -1.4 dBFS | 6.3 KB |
| hit_light_5 | 0.380 s | -14.4 | -1.4 dBFS | 6.3 KB |
| hit_heavy_1 | 0.850 s | -14.9 | -1.1 dBFS | 12.8 KB |
| hit_heavy_2 | 0.850 s | -14.1 | -1.8 dBFS | 12.8 KB |
| hit_heavy_3 | 0.850 s | -14.0 | -1.0 dBFS | 12.8 KB |
| hit_heavy_4 | 0.850 s | -14.1 | -1.0 dBFS | 12.8 KB |
| hit_heavy_5 | 0.850 s | -14.4 | -1.5 dBFS | 12.8 KB |
| block_1 | 0.400 s | -14.2 | -1.6 dBFS | 6.6 KB |
| block_2 | 0.400 s | -14.2 | -1.6 dBFS | 6.6 KB |
| bodyfall_1 | 0.920 s | -14.9 | -0.9 dBFS | 13.9 KB |
| bodyfall_2 | 0.950 s | -14.1 | -1.4 dBFS | 14.3 KB |

Files that land under -14 LUFS reached the peak cap: limiting stopped at the allowed amount.

## Hashashin's steel

`blade_throw` (0.62 s), `blade_draw` (0.60 s), `blade_hit` (0.34 s) and `smoke_ball` (1.00 s) are our own: synthesized from noise and sine partials with numpy (`art/hashashin/sounds.py`), no recording in them. Mono 44.1 kHz MP3, 112 kbps, peak about -1.5 dBFS.

## Rakhsh, the horse of Rostam

`horse_neigh` (1.55 s) and `horse_gallop` (1.10 s) are our own: synthesized from sine partials and noise with numpy (`art/rakhsh/sounds.py`), no recording in them. Mono 44.1 kHz MP3, 112 kbps.
