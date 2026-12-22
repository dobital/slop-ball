// Songs as chord progressions with patterns (pure, without WebAudio). 16 steps (16th notes) per bar.
//   key: MIDI root · chords: [distance to the root, chord type] · bars: bars per chord
//   arp: per step which chord note (counting on past the octave) or null
//   bass: x root, o octave higher, f fifth, . rest · drums: k kick, h hi-hat, o open, c clap
//   *From: from which round on the voice comes in
export const STEPS = 16;
export const QUALITIES = { m: [0, 3, 7, 10], M: [0, 4, 7, 11], D: [0, 4, 7, 10], s: [0, 5, 7, 10] };

const _ = null;
const bounce = [0, _, 2, 1, _, 3, 2, _, 4, _, 3, 2, _, 1, 2, _];
const ripple = [0, 2, 1, 3, 2, 4, 3, 5, 4, 6, 5, 3, 4, 2, 3, 1];
const sparse = [4, _, _, 2, _, _, 5, _, _, 3, _, _, 6, _, 4, _];
const float = [0, _, _, _, 4, _, _, 2, _, _, 6, _, _, _, 3, _];
const drive = [0, 2, 4, 2, 5, 2, 4, 2, 6, 2, 4, 2, 5, 2, 4, 2];

const FOUR = 'x...x...x...x...';
const OFF_HAT = '..x...x...x...x.';
const CLAP = '....x.......x...';

const base = { bars: 2, arpOct: 1, padVol: 0.03, padCutoff: 1500, arpVol: 0.07, bassVol: 0.16, reverb: 0.4, echo: 0.45 };

export const SONGS = {
  title: {
    ...base,
    bpm: 100,
    key: 55,
    chords: [[0, 'M'], [-3, 'm'], [5, 'M'], [7, 'D']],
    arp: bounce,
    arpFrom: 1,
    bass: 'x.....x.x.....o.',
    bassFrom: 1,
    drums: { k: 'x.........x.....', h: '....x.......x...' },
    drumsFrom: 2,
    padVol: 0.035,
  },
  // Starbugs board: bouncy, a bit like a bug-hunt
  bugs: {
    ...base,
    bpm: 124,
    key: 50,
    chords: [[0, 'm'], [3, 'M'], [5, 'D'], [-2, 'M']],
    bars: 1,
    arp: drive,
    pluck: 'square',
    arpVol: 0.04,
    bass: 'x.xox.x.x.xox.f.',
    drums: { k: FOUR, h: 'x.x.x.x.x.x.x.x.', c: CLAP },
  },
  // Chroma board: glittering arpeggios
  chroma: {
    ...base,
    bpm: 112,
    key: 52,
    chords: [[0, 'm'], [-4, 'M'], [-9, 'M'], [-2, 's']],
    arp: ripple,
    bass: 'x...x.o.x...x.f.',
    drums: { k: FOUR, h: OFF_HAT, c: CLAP },
    drumsFrom: 1,
    padCutoff: 1800,
  },
  // Black hole: slow, wide, deep
  cosmos: {
    ...base,
    bpm: 92,
    key: 45,
    chords: [[0, 'm'], [-4, 'M'], [-7, 'M'], [-5, 's']],
    arp: float,
    bass: 'x.......x...o...',
    drums: { k: 'x.......x.......', h: '....x.......x...', o: '..............x.' },
    drumsFrom: 1,
    padVol: 0.045,
    padCutoff: 1100,
    reverb: 0.65,
    echo: 0.6,
  },
  over: {
    ...base,
    bpm: 72,
    key: 45,
    chords: [[0, 'm'], [-4, 'M'], [-7, 'M'], [-2, 'M']],
    arp: sparse,
    arpVol: 0.05,
    bass: 'x...............',
    drums: {},
    padVol: 0.04,
    reverb: 0.6,
  },
};
