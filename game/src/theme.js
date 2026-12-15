// Twin Lanterns — shared constants: scene geometry, palettes, level table.
//
// The scene is drawn in a fixed 560x520 coordinate space on both panels.
// Everything visual (sky, rooftops, lantern strings, stalls, river) is
// generated from a seed, so a level is fully described by (seed, level).

export const SCENE_W = 560;
export const SCENE_H = 520;

// Horizon layout, top to bottom.
export const LAYOUT = {
  skyBottom: 300,      // rooftops begin around here
  streetTop: 392,      // market street surface
  riverTop: 452,       // waterline
  bridgeY: 438,        // arched bridge deck
};

// Eight levels: differences grow 5 -> 12 while the clock tightens.
// secondsPerDiff shrinks, so later levels are faster per find, not just longer.
export const LEVELS = [
  { diffs: 5,  seconds: 150, hints: 3, label: 'First lighting' },
  { diffs: 6,  seconds: 165, hints: 3, label: 'Paper and glue' },
  { diffs: 7,  seconds: 175, hints: 3, label: 'The drum seller' },
  { diffs: 8,  seconds: 185, hints: 2, label: 'River reflections' },
  { diffs: 9,  seconds: 195, hints: 2, label: 'Cat on the tiles' },
  { diffs: 10, seconds: 205, hints: 2, label: 'Firework weather' },
  { diffs: 11, seconds: 215, hints: 1, label: 'The twin parade' },
  { diffs: 12, seconds: 225, hints: 1, label: 'Lantern master' },
];

export const MISS_PENALTY_SECONDS = 5;
export const FIND_POINTS = 100;
export const HINT_COST_POINTS = 40;
export const TIME_BONUS_PER_SECOND = 2;

// Lantern / accent colours. A "colour" difference swaps one entry for a
// neighbour in this list, which is visible but not garish.
export const LANTERN_COLOURS = [
  '#e5484d', // festival red
  '#f59e0b', // amber
  '#ffc94d', // gold
  '#2ec4b6', // teal
  '#7c5cff', // violet
  '#ff7ab6', // blossom pink
  '#4da3ff', // river blue
  '#8ee08a', // jade
];

export const AWNING_COLOURS = [
  ['#b5343c', '#f3e2c7'],
  ['#1f6f6b', '#f3e2c7'],
  ['#31509e', '#f3e2c7'],
  ['#7a3b8f', '#f3e2c7'],
  ['#c46a1b', '#f3e2c7'],
];

export const PALETTE = {
  skyTop: '#171233',
  skyMid: '#2b1a52',
  skyLow: '#4a2560',
  skyGlow: '#8a3b5e',
  moon: '#f7e8c3',
  moonShade: '#e5cf9e',
  roofFar: '#241640',
  roofNear: '#170f2e',
  wallFar: '#31204f',
  wallNear: '#241743',
  windowLit: '#ffd97a',
  windowDark: '#120b26',
  street: '#2a1c42',
  streetEdge: '#3c2860',
  riverTop: '#1d2a5e',
  riverBottom: '#101a3d',
  bridge: '#3a2456',
  bridgeRail: '#57397e',
  treeTrunk: '#1c1132',
  blossom: '#e88bb4',
  blossomDeep: '#c45f92',
  ink: '#f6ead2',
  gold: '#ffc94d',
  goldDeep: '#e08a1e',
  red: '#e5484d',
  teal: '#2ec4b6',
};

// Small deterministic RNG (mulberry32). Same seed -> same street, every time.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngRange(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function rngInt(rng, lo, hi) {
  return Math.floor(rngRange(rng, lo, hi + 1));
}

export function rngPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// Shuffle a copy; the input order is left alone so callers can reuse it.
export function shuffled(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}
