// Finisher scenes: one timeline per fighter, in fight frames (60 a second). Plain data, so the rules (sim.js), the bodies
// (rig.js) and the camera and effects (cinema.js) all read the same script.
//
// x runs from the attacker towards the victim, measured from the point between them; y is height, z depth.
//   att, def   clips: [from, to, clip, first clip frame, last clip frame, blend]   ('loop' instead of the last frame repeats it)
//   move       [frame, x, y, z] keys, eased between
//   hide       [from, to] frames in which the body is not drawn
//   turn       [from, to] frames in which the attacker faces the other way
//   hits       [frame, power, hit stop]
//   ice        frames in which the victim is a block of ice
//   shots      camera: { t, cut, at: [x, y], ang, r, h, roll, fov } from → to; a shot runs until the next one
//   blow       what the last frame does to the victim
const STAGGER = 'rx15_stagger', TUMBLE = 'rx06_tumble', LYING = 'rx08_knockdown_hold';

export const SCENES = {
  // Inferno: two sword blows, a leap out of the flames above the victim, a pillar of fire from the cracked floor
  ember: {
    name: { en: 'Inferno', fa: 'دوزخ' }, len: 214,
    hits: [[17, 0.8, 5], [49, 1, 7], [120, 1.2, 10], [172, 1.1, 5], [184, 0.6, 0], [196, 0.6, 0]],
    att: [[0, 14, 'sp09b_heavy_cut', 0, 12, 4], [14, 34, 'sp09b_heavy_cut', 12, 30, 0], [34, 48, 'n05_rising_cut', 0, 13, 6], [48, 70, 'n05_rising_cut', 13, 32, 0],
      [70, 84, 'sp02_ash_step', 0, 12, 5], [84, 114, 'ar06_descending_blade', 0, 11, 0], [114, 124, 'ar06_descending_blade', 11, 21, 0], [124, 142, 'ar06_descending_blade', 21, 48, 0],
      [142, 170, 'sp04_hearth_mid', 0, 20, 6], [170, 214, 'sp04_hearth_mid', 20, 38, 0]],
    def: [[0, 16, STAGGER, 0, 12, 4], [16, 48, 'rx02_hit_heavy', 0, 26, 2], [48, 70, 'rx05_launch', 0, 24, 2], [70, 134, TUMBLE, 0, 'loop', 4],
      [134, 168, LYING, 0, 'loop', 3], [168, 214, TUMBLE, 0, 'loop', 5]],
    move: {
      att: [[0, -0.5, 0, 0], [34, -0.42, 0, 0], [83, -0.5, 0, 0], [84, -0.15, 1.95, 0], [112, 0.0, 1.85, 0], [124, 0.25, 0.9, 0], [134, 0.02, 0, 0], [214, -0.1, 0, 0]],
      def: [[0, 0.5, 0, 0], [48, 0.55, 0, 0], [80, 0.8, 1.2, 0], [114, 0.88, 1.25, 0], [122, 0.9, 1.0, 0], [133, 1.1, 0, 0], [168, 1.15, 0, 0], [186, 1.15, 1.25, 0], [214, 1.15, 1.05, 0]],
    },
    hide: { att: [83, 90] }, turn: [],
    shots: [
      { t: 0, cut: true, from: { at: [0, 1.2], ang: -0.75, r: 2.7, h: 1.0 }, to: { at: [0.1, 1.25], ang: -0.35, r: 2.3, h: 1.15 } },
      { t: 36, cut: true, from: { at: [0.3, 1.0], ang: 0.55, r: 2.9, h: 0.45, roll: 0.06 }, to: { at: [0.45, 1.75], ang: 0.4, r: 3.5, h: 0.35, roll: 0.03 } },
      { t: 84, cut: true, from: { at: [0.35, 2.65], ang: -0.35, r: 3.3, h: 2.2, roll: -0.08 }, to: { at: [0.45, 2.45], ang: 0.05, r: 2.8, h: 2.0, roll: -0.03 } },
      { t: 120, from: { at: [0.55, 1.9], ang: 0.12, r: 3.2, h: 1.8 }, to: { at: [0.7, 0.8], ang: 0.25, r: 3.9, h: 1.2 } },
      { t: 146, cut: true, from: { at: [0.35, 0.95], ang: -0.7, r: 3.1, h: 0.55 }, to: { at: [0.7, 1.4], ang: -0.3, r: 4.3, h: 0.9 } },
    ],
    blow: { dmg: 30, kd: 'launch', push: 1 },
  },
  // Last dance: three blows on the beat, a spiral of fire that holds the victim in the air, and both rings into the floor
  dancer: {
    name: { en: 'Last dance', fa: 'آخرین رقص' }, len: 196,
    hits: [[35, 0.7, 5], [53, 0.8, 6], [83, 1, 8], [106, 0.5, 2], [122, 0.5, 2], [138, 0.5, 2], [158, 1.4, 12]],
    att: [[0, 88, 'ul01_dance_of_embers', 0, 88, 5], [88, 158, 'sp07_ring_of_fire', 0, 70, 8], [158, 196, 'sp07_ring_of_fire', 70, 90, 0]],
    def: [[0, 34, STAGGER, 0, 24, 4], [34, 52, 'rx02_hit_heavy', 0, 20, 2], [52, 83, 'rx02_hit_heavy', 0, 34, 2], [83, 107, 'rx05_launch', 0, 24, 2], [107, 158, TUMBLE, 0, 'loop', 4], [158, 196, LYING, 0, 'loop', 4]],
    move: {
      att: [[0, -0.55, 0, 0], [35, -0.5, 0, 0], [83, -0.45, 0, 0], [110, -0.85, 0, 0], [150, -0.75, 0, 0], [158, -0.55, 0, 0], [196, -0.6, 0, 0]],
      def: [[0, 0.5, 0, 0], [35, 0.5, 0, 0], [60, 0.68, 0, 0], [83, 0.7, 0, 0], [108, 0.85, 0.7, 0], [152, 0.85, 0.85, 0], [160, 0.85, 0, 0], [196, 0.85, 0, 0]],
    },
    hide: {}, turn: [],
    shots: [
      { t: 0, cut: true, from: { at: [-0.1, 1.25], ang: -0.8, r: 2.6, h: 1.1 }, to: { at: [0.05, 1.2], ang: -0.3, r: 2.7, h: 1.2 } },
      { t: 44, cut: true, from: { at: [0.1, 1.15], ang: 0.6, r: 2.8, h: 0.6, roll: 0.05 }, to: { at: [0.2, 1.1], ang: 0.3, r: 2.7, h: 0.8 } },
      { t: 84, cut: true, from: { at: [0.2, 1.0], ang: 0.35, r: 3.3, h: 0.5 }, to: { at: [0.2, 1.7], ang: -0.35, r: 4.0, h: 0.8, roll: -0.05 } },
      { t: 146, cut: true, from: { at: [0.1, 1.5], ang: -0.55, r: 3.4, h: 1.5 }, to: { at: [0.15, 0.7], ang: -0.35, r: 3.5, h: 0.7 } },
      { t: 168, from: { at: [0.15, 0.7], ang: -0.35, r: 3.5, h: 0.7 }, to: { at: [0.1, 0.95], ang: -0.15, r: 4.1, h: 1.0 } },
    ],
    blow: { dmg: 30, kd: 'launch', push: 1 },
  },
  // Absolute zero: the cold climbs the victim until only a statue is left; one blow breaks it
  frost: {
    name: { en: 'Absolute zero', fa: 'صفر مطلق' }, len: 208,
    hits: [[30, 0.6, 3], [86, 0.7, 4], [138, 1.4, 12], [190, 0.6, 0]],
    att: [[0, 28, 'sp04_hearth_mid', 0, 20, 5], [28, 56, 'sp04_hearth_mid', 20, 44, 0], [56, 84, 'fr40_ice_shot', 0, 17, 8], [84, 104, 'fr40_ice_shot', 17, 34, 0],
      [104, 132, 'sp09b_heavy_cut', 0, 10, 8], [132, 140, 'sp09b_heavy_cut', 10, 18, 0], [140, 168, 'sp09b_heavy_cut', 18, 40, 0], [168, 208, 'fr14_uppercut', 0, 14, 8]],
    def: [[0, 138, STAGGER, 0, 24, 5], [138, 208, STAGGER, 0, 40, 3]],
    move: {
      att: [[0, -0.5, 0, 0], [30, -0.5, 0, 0], [56, -0.95, 0, 0], [104, -0.95, 0, 0], [134, -0.5, 0, 0], [208, -0.45, 0, 0]],
      def: [[0, 0.5, 0, 0], [40, 0.55, 0, 0], [84, 0.55, 0, 0], [92, 0.62, 0, 0], [138, 0.62, 0, 0], [152, 0.85, 0, 0], [208, 0.65, 0, 0]],
    },
    hide: {}, turn: [], ice: [44, 138],
    shots: [
      { t: 0, cut: true, from: { at: [0, 0.7], ang: 0.7, r: 2.6, h: 0.5 }, to: { at: [0.25, 0.8], ang: 0.35, r: 2.3, h: 0.6 } },
      { t: 44, cut: true, from: { at: [0.5, 1.15], ang: -0.9, r: 2.2, h: 0.8, roll: 0.05 }, to: { at: [0.4, 1.35], ang: 0.1, r: 2.1, h: 1.45 } },
      { t: 104, cut: true, from: { at: [-0.1, 1.2], ang: 0.85, r: 2.5, h: 1.5, roll: -0.06 }, to: { at: [0.15, 1.25], ang: 0.6, r: 2.0, h: 1.3, roll: -0.03 } },
      { t: 137, cut: true, from: { at: [0.4, 1.1], ang: -0.2, r: 3.6, h: 0.5 }, to: { at: [0.35, 1.15], ang: -0.45, r: 3.0, h: 0.65 } },
      { t: 176, from: { at: [0.2, 1.2], ang: -0.5, r: 2.9, h: 0.5 }, to: { at: [0.2, 1.4], ang: -0.55, r: 3.3, h: 0.45 } },
    ],
    blow: { dmg: 30, kd: 'launch', push: 1 },
  },
  // Abyss: dropped through the floor, struck from three sides in the fall, buried by the last blow
  shadow: {
    name: { en: 'Abyss', fa: 'مغاک' }, len: 216,
    hits: [[15, 0.7, 5], [88, 0.8, 6], [110, 0.8, 6], [136, 1.2, 9], [146, 1, 6], [200, 0.5, 0]],
    att: [[0, 15, 'sh11_straight', 0, 11, 4], [15, 30, 'sh11_straight', 11, 26, 0], [30, 62, 'sh02_victory', 6, 38, 8], [62, 80, 'sh21_jump_kick', 0, 6, 0], [80, 98, 'sh21_jump_kick', 6, 18, 0],
      [98, 108, 'ar05_hop_spin_kick', 6, 15, 0], [108, 120, 'ar05_hop_spin_kick', 15, 25, 0], [120, 134, 'ar06_descending_blade', 2, 12, 0], [134, 142, 'ar06_descending_blade', 12, 21, 0],
      [142, 160, 'ar06_descending_blade', 21, 48, 0], [160, 216, 'sh02_victory', 0, 44, 10]],
    def: [[0, 14, STAGGER, 0, 10, 4], [14, 44, 'rx02_hit_heavy', 0, 30, 2], [44, 70, 'rx05_launch', 0, 20, 4], [70, 145, TUMBLE, 0, 'loop', 2], [145, 200, LYING, 0, 'loop', 2], [200, 216, TUMBLE, 0, 'loop', 5]],
    move: {
      att: [[0, -0.5, 0, 0], [66, -0.55, 0, 0], [67, -0.75, 1.25, 0], [84, -0.4, 1.2, 0], [96, -0.3, 1.15, 0], [97, 1.55, 1.35, 0], [108, 1.3, 1.25, 0], [119, 1.2, 1.15, 0],
        [120, -0.1, 2.05, 0], [132, 0.0, 1.9, 0], [144, 0.1, 0.4, 0], [152, -0.35, 0, 0], [216, -0.5, 0, 0]],
      def: [[0, 0.5, 0, 0], [44, 0.6, 0, 0], [60, 0.6, -1.9, 0], [61, 0.55, 3.6, 0], [84, 0.5, 1.25, 0], [96, 0.6, 1.25, 0], [108, 0.55, 1.2, 0], [120, 0.45, 1.25, 0], [135, 0.5, 1.15, 0], [145, 0.6, 0, 0],
        [198, 0.6, 0, 0], [216, 0.6, 0.8, 0]],
    },
    hide: { att: [62, 74, 95, 100, 118, 123], def: [57, 66] }, turn: [97, 119],
    shots: [
      { t: 0, cut: true, from: { at: [0, 1.25], ang: 0.6, r: 2.5, h: 1.3 }, to: { at: [0.2, 1.2], ang: 0.3, r: 2.4, h: 1.2 } },
      { t: 32, cut: true, from: { at: [0.3, 0.5], ang: -0.65, r: 2.9, h: 1.9, roll: 0.07 }, to: { at: [0.5, 0.1], ang: -0.45, r: 2.5, h: 1.7, roll: 0.03 } },
      { t: 61, cut: true, from: { at: [0.5, 3.0], ang: 0.1, r: 4.0, h: 1.2 }, to: { at: [0.5, 2.1], ang: 0.0, r: 3.5, h: 1.6 } },
      { t: 97, from: { at: [0.7, 2.2], ang: -0.3, r: 3.2, h: 1.7, roll: -0.06 }, to: { at: [0.6, 2.4], ang: -0.35, r: 3.1, h: 1.5, roll: -0.04 } },
      { t: 124, from: { at: [0.4, 2.5], ang: 0.35, r: 3.5, h: 1.0, roll: 0.05 }, to: { at: [0.4, 0.8], ang: 0.45, r: 3.7, h: 0.8 } },
      { t: 160, cut: true, from: { at: [0.1, 1.0], ang: 0.7, r: 3.1, h: 0.55 }, to: { at: [0.1, 1.2], ang: 0.4, r: 3.6, h: 0.7 } },
    ],
    blow: { dmg: 30, kd: 'launch', push: 1 },
  },
  // Strike while hot: two blows of the iron fist, a third from below, and the hammer comes down
  kaveh: {
    name: { en: 'Strike while hot', fa: 'تا تنور داغ است' }, len: 170,
    hits: [[24, 0.7, 5], [56, 0.8, 6], [88, 1, 8], [134, 1.5, 12]],
    att: [[0, 24, 'kv11_iron', 0, 11, 5], [24, 44, 'kv11_iron', 11, 30, 0], [44, 56, 'kv13_fall', 2, 13, 6], [56, 72, 'kv13_fall', 13, 32, 0],
      [72, 88, 'kv14_upper', 0, 12, 6], [88, 106, 'kv14_upper', 12, 32, 0], [106, 134, 'kv30_mallet', 0, 22, 8], [134, 170, 'kv30_mallet', 22, 52, 0]],
    def: [[0, 134, STAGGER, 0, 'loop', 4], [134, 170, 'rx04_hit_overhead', 0, 32, 2]],
    move: { att: [[0, -0.5, 0, 0], [170, -0.42, 0, 0]], def: [[0, 0.5, 0, 0], [88, 0.62, 0, 0], [170, 0.62, 0, 0]] },
    hide: {}, turn: [],
    shots: [
      { t: 0, cut: true, from: { at: [0, 1.2], ang: 0.7, r: 2.6, h: 0.9 }, to: { at: [0.15, 1.2], ang: 0.35, r: 2.3, h: 1.1 } },
      { t: 52, cut: true, from: { at: [0.2, 1.2], ang: -0.7, r: 2.4, h: 1.3, roll: 0.05 }, to: { at: [0.3, 1.25], ang: -0.4, r: 2.2, h: 1.1 } },
      { t: 104, cut: true, from: { at: [0, 1.5], ang: 0.55, r: 3.2, h: 0.45 }, to: { at: [0.2, 1.25], ang: 0.3, r: 2.8, h: 0.6 } },
      { t: 136, from: { at: [0.3, 0.9], ang: 0.1, r: 3.0, h: 0.9 }, to: { at: [0.2, 1.1], ang: -0.2, r: 3.5, h: 0.8 } },
    ],
    blow: { dmg: 30, kd: 'launch', push: 1 },
  },
  // The serpents' feast: one bites, the other bites, both wind round the prey and hold it up, and the burning fist comes from below
  zahhak: {
    name: { en: "The serpents' feast", fa: 'ضیافت مارها' }, len: 204,
    hits: [[30, 0.7, 5], [52, 0.8, 6], [76, 0.9, 7], [108, 0.5, 3], [140, 1.5, 13], [168, 0.9, 5]],
    att: [[0, 204, 'za_feast', 0, 204, 5]], def: [[0, 204, 'za_prey', 0, 204, 4]],
    move: {
      att: [[0, -0.6, 0, 0], [76, -0.55, 0, 0], [106, -0.5, 0, 0], [128, -0.42, 0, 0], [140, -0.2, 0, 0], [172, -0.3, 0, 0], [204, -0.35, 0, 0]],
      def: [[0, 0.6, 0, 0], [30, 0.6, 0, 0], [54, 0.7, 0, 0], [78, 0.62, 0, 0], [106, 0.55, 0.42, 0], [139, 0.5, 0.46, 0], [152, 0.95, 0.95, 0], [168, 1.35, 0, 0], [204, 1.45, 0, 0]],
    },
    hide: {}, turn: [],
    shots: [
      { t: 0, cut: true, from: { at: [-0.3, 1.45], ang: 0.75, r: 2.3, h: 1.35 }, to: { at: [0.0, 1.35], ang: 0.45, r: 2.4, h: 1.25 } },
      { t: 44, cut: true, from: { at: [0.15, 1.3], ang: -0.65, r: 2.5, h: 1.0, roll: 0.05 }, to: { at: [0.2, 1.3], ang: -0.35, r: 2.6, h: 0.9 } },
      { t: 82, cut: true, from: { at: [0.1, 1.2], ang: 0.5, r: 3.0, h: 0.55 }, to: { at: [0.15, 1.6], ang: 0.2, r: 3.0, h: 0.6, roll: -0.04 } },
      { t: 126, cut: true, from: { at: [0.0, 1.25], ang: -0.5, r: 3.0, h: 0.35, roll: 0.05 }, to: { at: [0.25, 1.65], ang: -0.35, r: 3.5, h: 0.3 } },
      { t: 160, from: { at: [0.3, 1.5], ang: -0.35, r: 3.6, h: 0.35 }, to: { at: [0.3, 1.1], ang: -0.15, r: 4.1, h: 0.9 } },
    ],
    blow: { dmg: 30, kd: 'launch', push: 1 },
  },
  // Seven labours: seven blows, each heavier than the one before, the last with the mace out of the sky. Then he leans on it in the dust
  rostam: {
    name: { en: 'Seven labours', fa: 'هفت‌خان' }, len: 214,
    hits: [[24, 0.5, 4], [42, 0.6, 4], [60, 0.7, 5], [80, 0.8, 6], [102, 0.9, 7], [124, 1.1, 8], [160, 1.6, 14]],
    att: [[0, 214, 'ro_labours', 0, 214, 5]], def: [[0, 214, 'ro_prey', 0, 214, 4]],
    move: {
      att: [[0, -0.6, 0, 0], [24, -0.56, 0, 0], [42, -0.48, 0, 0], [56, -0.86, 0, 0], [66, -0.86, 0, 0], [80, -0.36, 0, 0], [92, -0.5, 0, 0], [102, -0.34, 0, 0], [116, -0.62, 0, 0], [124, -0.58, 0, 0], [138, -0.5, 0, 0], [150, -0.42, 0.75, 0], [160, -0.42, 0, 0], [214, -0.4, 0, 0]],
      def: [[0, 0.6, 0, 0], [24, 0.6, 0, 0], [59, 0.66, 0, 0], [66, 0.84, 0, 0], [80, 0.66, 0, 0], [92, 0.78, 0, 0], [102, 0.78, 0, 0], [114, 0.9, 0, 0], [124, 0.82, 0, 0], [138, 0.9, 0.95, 0], [152, 0.9, 1.0, 0], [160, 0.9, 0, 0], [214, 0.95, 0, 0]],
    },
    hide: {}, turn: [],
    shots: [
      { t: 0, cut: true, from: { at: [0.0, 1.35], ang: 0.7, r: 3.1, h: 1.2 }, to: { at: [0.1, 1.35], ang: 0.4, r: 2.9, h: 1.25 } },
      { t: 50, cut: true, from: { at: [0.1, 1.35], ang: -0.6, r: 3.1, h: 0.9, roll: 0.05 }, to: { at: [0.15, 1.3], ang: -0.35, r: 3.0, h: 0.8 } },
      { t: 91, cut: true, from: { at: [0.15, 1.3], ang: 0.5, r: 3.1, h: 0.6 }, to: { at: [0.2, 1.45], ang: 0.25, r: 3.3, h: 0.55, roll: -0.04 } },
      { t: 128, cut: true, from: { at: [0.2, 2.1], ang: -0.35, r: 4.0, h: 0.4, roll: 0.05 }, to: { at: [0.25, 1.9], ang: -0.25, r: 4.2, h: 0.4 } },
      { t: 160, from: { at: [0.25, 1.1], ang: -0.25, r: 4.0, h: 0.5 }, to: { at: [0.2, 1.3], ang: 0.1, r: 4.3, h: 0.9 } },
    ],
    blow: { dmg: 30, kd: 'launch', push: 1 },
  },
  // Son of the storm: three thrusts and a lunge, up into the sky on the wind, and the spear after them. He has turned his back when it comes down
  sohrab: {
    name: { en: 'Son of the storm', fa: 'پسر توفان' }, len: 208,
    hits: [[24, 0.5, 4], [42, 0.6, 4], [60, 0.7, 5], [82, 0.9, 7], [108, 1.1, 9], [166, 1.6, 14]],
    att: [[0, 208, 'so_storm', 0, 208, 5]], def: [[0, 208, 'so_prey', 0, 208, 4]],
    move: {
      att: [[0, -0.75, 0, 0], [24, -0.72, 0, 0], [35, -0.98, 0, 0], [42, -0.95, 0, 0], [60, -0.92, 0, 0], [74, -1.1, 0, 0], [82, -1.0, 0, 0], [98, -0.62, 0, 0], [108, -0.5, 0, 0], [130, -0.75, 0, 0], [208, -0.75, 0, 0]],
      def: [[0, 0.6, 0, 0], [24, 0.6, 0, 0], [60, 0.68, 0, 0], [82, 0.7, 0, 0], [98, 0.62, 0, 0], [108, 0.62, 0, 0], [128, 0.8, 1.75, 0], [156, 0.85, 1.85, 0], [166, 0.85, 0, 0], [208, 0.85, 0, 0]],
    },
    hide: {}, turn: [],
    shots: [
      { t: 0, cut: true, from: { at: [-0.1, 1.25], ang: 0.7, r: 3.0, h: 1.2 }, to: { at: [0.0, 1.25], ang: 0.4, r: 2.8, h: 1.2 } },
      { t: 38, cut: true, from: { at: [0.0, 1.25], ang: -0.6, r: 3.0, h: 0.9, roll: 0.05 }, to: { at: [0.05, 1.2], ang: -0.35, r: 3.0, h: 0.8 } },
      { t: 74, cut: true, from: { at: [0.0, 1.15], ang: 0.45, r: 3.2, h: 0.55 }, to: { at: [0.1, 1.5], ang: 0.25, r: 3.6, h: 0.5, roll: -0.04 } },
      { t: 112, cut: true, from: { at: [0.1, 1.9], ang: -0.3, r: 4.2, h: 0.4, roll: 0.05 }, to: { at: [0.1, 2.4], ang: -0.15, r: 4.4, h: 0.4 } },
      { t: 148, cut: true, from: { at: [-0.2, 1.55], ang: 0.55, r: 4.0, h: 0.8 }, to: { at: [-0.05, 1.45], ang: 0.4, r: 3.8, h: 0.8 } },
      { t: 166, from: { at: [-0.05, 1.1], ang: 0.4, r: 3.7, h: 0.6 }, to: { at: [0.0, 1.2], ang: 0.1, r: 4.2, h: 0.9 } },
    ],
    blow: { dmg: 30, kd: 'launch', push: 1 },
  },
  // The arrow of the border: from the front, from behind, from above, and then the whole draw with the sun rising behind him
  arash: {
    name: { en: 'The arrow of the border', fa: 'تیر مرز' }, len: 214,
    hits: [[35, 0.7, 5], [65, 0.8, 6], [95, 0.9, 7], [179, 1.6, 14]],
    att: [[0, 214, 'ar_border', 0, 214, 5]], def: [[0, 214, 'ar_prey', 0, 214, 4]],
    move: {
      att: [[0, -0.7, 0, 0], [22, -1.5, 0, 0], [43, -1.55, 0, 0], [44, 2.5, 0, 0], [71, 2.55, 0, 0], [72, -1.1, 1.5, 0], [84, -0.95, 1.9, 0], [96, -0.9, 1.75, 0], [108, -1.0, 0, 0], [117, -1.0, 0, 0], [118, -2.0, 0, 0], [214, -2.05, 0, 0]],
      def: [[0, 0.55, 0, 0], [35, 0.55, 0, 0], [44, 0.7, 0, 0], [65, 0.7, 0, 0], [74, 0.55, 0, 0], [95, 0.55, 0, 0], [178, 0.6, 0, 0], [184, 1.4, 0.45, 0], [200, 3.6, 0.7, 0], [214, 4.6, 0.5, 0]],
    },
    hide: {}, turn: [44, 72],
    shots: [
      { t: 0, cut: true, from: { at: [-0.4, 1.3], ang: 0.65, r: 2.9, h: 1.3 }, to: { at: [-0.45, 1.3], ang: 0.4, r: 3.2, h: 1.25 } },
      { t: 44, cut: true, from: { at: [1.55, 1.25], ang: -0.6, r: 3.3, h: 0.95, roll: 0.05 }, to: { at: [1.55, 1.25], ang: -0.4, r: 3.2, h: 0.9 } },
      { t: 72, cut: true, from: { at: [-0.25, 1.75], ang: 0.4, r: 4.2, h: 0.5, roll: -0.05 }, to: { at: [-0.25, 1.6], ang: 0.25, r: 4.2, h: 0.55 } },
      { t: 118, cut: true, from: { at: [-1.75, 1.4], ang: 0.5, r: 2.7, h: 1.15 }, to: { at: [-1.7, 1.45], ang: 0.2, r: 2.2, h: 1.2 } },
      { t: 174, from: { at: [-1.7, 1.45], ang: 0.2, r: 2.2, h: 1.2 }, to: { at: [-0.4, 1.3], ang: 0.1, r: 4.4, h: 1.0 } },
      { t: 190, cut: true, from: { at: [-2.0, 1.4], ang: -0.45, r: 2.5, h: 1.0 }, to: { at: [-1.95, 1.4], ang: -0.3, r: 2.9, h: 1.1 } },
    ],
    blow: { dmg: 30, kd: 'launch', push: 1 },
  },
  // 24 the ball · 50 out of the smoke behind him, through · 80 under his guard · 106 over his back · 146 both points · 160 off him with both feet
  hashashin: {
    name: { en: 'The night of Alamut', fa: 'شب الموت' }, len: 206,
    hits: [[50, 0.8, 6], [80, 0.8, 6], [106, 0.9, 7], [146, 1.3, 12], [160, 1.4, 8]],
    att: [[0, 206, 'ha_night', 0, 206, 5]], def: [[0, 206, 'ha_prey', 0, 206, 4]],
    move: {
      att: [[0, -0.62, 0, 0], [16, -0.95, 0, 0], [29, -1.0, 0, 0], [30, 1.75, 0, 0], [42, 1.7, 0, 0], [58, -1.25, 0, -0.1], [64, -1.4, 0, 0], [70, -1.3, 0, 0], [90, 1.35, 0, 0.05], [95, 1.3, 0, 0], [98, 1.0, 0.1, 0], [106, 0.25, 0.95, 0], [116, -0.9, 0, 0], [122, -1.15, 0, 0], [134, -1.2, 0, 0], [146, 0.02, 0.55, 0], [158, 0.0, 0.5, 0], [168, -0.8, 0.95, 0], [180, -1.45, 0, 0], [206, -1.45, 0, 0]],
      def: [[0, 0.5, 0, 0], [50, 0.5, 0, 0], [58, 0.42, 0, 0], [80, 0.42, 0, 0], [90, 0.5, 0, 0], [106, 0.5, 0, 0], [116, 0.42, 0, 0], [144, 0.42, 0, 0], [150, 0.55, 0, 0], [160, 0.55, 0, 0], [174, 1.9, 0.7, 0], [190, 3.2, 0.8, 0], [206, 3.8, 0.5, 0]],
    },
    hide: { att: [27, 38] }, turn: [30, 64, 92, 120],
    shots: [
      { t: 0, cut: true, from: { at: [-0.4, 1.3], ang: 0.6, r: 2.7, h: 1.3 }, to: { at: [-0.4, 1.15], ang: 0.35, r: 3.0, h: 1.1 } },
      { t: 30, cut: true, from: { at: [0.55, 1.2], ang: -0.45, r: 3.3, h: 1.0, roll: 0.05 }, to: { at: [0.0, 1.15], ang: -0.2, r: 3.4, h: 0.95 } },
      { t: 64, cut: true, from: { at: [-0.1, 0.9], ang: 0.35, r: 3.3, h: 0.5, roll: -0.05 }, to: { at: [0.3, 0.95], ang: 0.1, r: 3.3, h: 0.55 } },
      { t: 92, cut: true, from: { at: [0.5, 1.25], ang: -0.45, r: 3.5, h: 0.6 }, to: { at: [0.0, 1.35], ang: -0.2, r: 3.9, h: 0.75 } },
      { t: 120, cut: true, from: { at: [-0.95, 1.1], ang: 0.7, r: 2.4, h: 0.9 }, to: { at: [0.0, 1.35], ang: 0.25, r: 3.4, h: 0.8 } },
      { t: 172, cut: true, from: { at: [-1.3, 0.95], ang: -0.5, r: 3.0, h: 0.7 }, to: { at: [-1.35, 0.95], ang: -0.3, r: 2.5, h: 0.8 } },
    ],
    blow: { dmg: 30, kd: 'launch', push: 1 },
  },
};

const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** [x, y, z] of a body at frame t */
export function placeAt(keys, t) {
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) {
    const a = keys[i - 1], b = keys[i], k = ease((t - a[0]) / (b[0] - a[0]));
    return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
  }
  return keys[keys.length - 1].slice(1);
}
export const within = (list, t) => { for (let i = 0; i < (list?.length || 0); i += 2) if (t >= list[i] && t < list[i + 1]) return true; return false; };

/** The clip of one body at frame t → { id, f, b, k }; k changes with every new segment. len: length of a clip by name */
export function clipAt(list, t, len) {
  let i = list.length - 1;
  while (i > 0 && t < list[i][0]) i--;
  const [t0, t1, id, f0, f1, b] = list[i];
  const f = f1 === 'loop' ? (f0 + t - t0) % len(id) : f0 + (f1 - f0) * Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  return { id, f, b };
}

const LENS = { ang: 0, r: 3, h: 1, roll: 0, fov: 0.72 };
/** The camera at frame t → { x, y, ang, r, h, roll, fov, cut } */
export function shotAt(scene, t) {
  const S = scene.shots;
  let i = S.length - 1;
  while (i > 0 && t < S[i].t) i--;
  const s = S[i], end = S[i + 1] ? S[i + 1].t : scene.len, u = Math.min(1, Math.max(0, (t - s.t) / (end - s.t))), k = 1 - (1 - u) ** 2;
  const a = { ...LENS, ...s.from }, b = { ...LENS, ...s.to }, mix = (n) => a[n] + (b[n] - a[n]) * k;
  return { x: a.at[0] + (b.at[0] - a.at[0]) * k, y: a.at[1] + (b.at[1] - a.at[1]) * k, ang: mix('ang'), r: mix('r'), h: mix('h'), roll: mix('roll'), fov: mix('fov'), cut: s.cut ? i : -1 };
}
