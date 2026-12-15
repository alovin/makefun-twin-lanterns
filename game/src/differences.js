// Twin Lanterns — choosing and describing the differences for a level.
//
// A difference is one element plus one mutation. Candidates are filtered so
// that no two differences sit on top of each other (a click must be
// unambiguous) and so the mix stays varied: colour swaps, vanishings,
// growth, shifts, lights toggling and one flipped cat.

import { LANTERN_COLOURS, AWNING_COLOURS, makeRng, rngPick, shuffled } from './theme.js';

// Which mutation types each element kind can take. Kinds missing here are
// pure scenery. 'colour' needs a colourIdx on the element (or, for melons
// and blossom, a painter that treats colour as a state flip).
const MUTATIONS_BY_KIND = {
  star: ['hide', 'grow'],
  cloud: ['hide', 'shift'],
  firework: ['colour', 'hide', 'grow'],
  kite: ['colour', 'hide', 'shift'],
  window: ['light'],
  sign: ['colour', 'hide'],
  smoke: ['hide', 'grow'],
  cat: ['hide', 'flip', 'shift'],
  lantern: ['colour', 'hide', 'grow'],
  flag: ['colour', 'hide'],
  awning: ['colour'],
  drum: ['colour', 'hide'],
  jar: ['colour', 'hide'],
  melon: ['colour', 'hide'],
  box: ['colour', 'hide'],
  umbrella: ['colour', 'hide'],
  blossom: ['colour', 'hide', 'grow'],
  lamp: ['colour', 'hide'],
  boat: ['colour', 'shift'],
  reflection: ['colour', 'hide'],
};

// Minimum centre-to-centre distance between two differences. Early levels
// spread them far apart; later levels pack a little tighter.
function minSpacing(levelIndex) {
  return Math.max(74, 118 - levelIndex * 6);
}

export function chooseDifferences(scene, levelIndex, count, seed) {
  const rng = makeRng(seed * 7919 + levelIndex * 104729 + 13);
  const candidates = shuffled(
    rng,
    scene.elements.filter((e) => MUTATIONS_BY_KIND[e.kind]),
  );

  const chosen = [];
  const spacing = minSpacing(levelIndex);

  // First pass: respect spacing and avoid repeating the same kind twice in
  // a row, so a level reads as a tour of the whole street.
  for (const element of candidates) {
    if (chosen.length >= count) break;
    if (chosen.some((d) => distance(d.element, element) < spacing)) continue;
    if (chosen.length && chosen[chosen.length - 1].element.kind === element.kind) continue;
    chosen.push(makeDifference(rng, element));
  }
  // Second pass: relax the kind rule, keep spacing.
  for (const element of candidates) {
    if (chosen.length >= count) break;
    if (chosen.some((d) => d.element.id === element.id)) continue;
    if (chosen.some((d) => distance(d.element, element) < spacing * 0.8)) continue;
    chosen.push(makeDifference(rng, element));
  }
  // Last resort: anything not already used. The street is dense enough
  // that this should never trigger, but a level must always be playable.
  for (const element of candidates) {
    if (chosen.length >= count) break;
    if (chosen.some((d) => d.element.id === element.id)) continue;
    chosen.push(makeDifference(rng, element));
  }

  return chosen;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function makeDifference(rng, element) {
  const options = MUTATIONS_BY_KIND[element.kind];
  const type = rngPick(rng, options);
  const mutation = { type };

  if (type === 'colour') {
    const paletteSize = element.kind === 'awning' ? AWNING_COLOURS.length : LANTERN_COLOURS.length;
    // Jump at least two steps around the palette so the change is a real
    // hue change, not a neighbouring shade.
    const jump = 2 + Math.floor(rng() * Math.max(1, paletteSize - 3));
    mutation.colourIdx = ((element.colourIdx ?? 0) + jump) % paletteSize;
  } else if (type === 'grow') {
    mutation.scale = rng() < 0.5 ? 1.5 : 0.62;
  } else if (type === 'shift') {
    const angle = rng() * Math.PI * 2;
    const dist = 26 + rng() * 16;
    mutation.dx = Math.round(Math.cos(angle) * dist);
    mutation.dy = Math.round(Math.sin(angle) * dist * 0.55);
  }

  return {
    element,
    mutation,
    found: false,
    // Click target: the element centre, widened a little for small items.
    // For a shifted element either position counts, handled in hitTest.
    radius: Math.max(21, element.r),
    label: describe(element, mutation),
  };
}

// Human-readable name for status messages and the level-clear recap.
const KIND_NAMES = {
  star: 'a star',
  cloud: 'a cloud',
  firework: 'a firework',
  kite: 'a kite',
  window: 'a window',
  sign: 'a shop sign',
  smoke: 'chimney smoke',
  cat: 'the roof cat',
  lantern: 'a lantern',
  flag: 'a bunting flag',
  awning: 'a stall awning',
  drum: 'a drum',
  jar: 'a jar',
  melon: 'a melon',
  box: 'a gift box',
  umbrella: 'an umbrella',
  blossom: 'blossom',
  lamp: 'a bridge lamp',
  boat: 'a boat lantern',
  reflection: 'a river reflection',
};

export function describe(element, mutation) {
  const name = KIND_NAMES[element.kind] ?? 'something';
  switch (mutation.type) {
    case 'hide': return `${name} vanished`;
    case 'colour': return `${name} changed colour`;
    case 'grow': return mutation.scale > 1 ? `${name} grew` : `${name} shrank`;
    case 'shift': return `${name} moved`;
    case 'light': return element.lit ? `${name} went dark` : `${name} lit up`;
    case 'flip': return `${name} turned around`;
    default: return name;
  }
}

// Did a click at scene coordinates (x, y) hit this difference?
export function hitTest(difference, x, y) {
  const { element, mutation, radius } = difference;
  if (Math.hypot(x - element.x, y - element.y) <= radius) return true;
  if (mutation.type === 'shift') {
    return Math.hypot(x - (element.x + mutation.dx), y - (element.y + mutation.dy)) <= radius;
  }
  return false;
}

// Mutation map for drawScene's right panel.
export function mutationMap(differences) {
  const map = new Map();
  for (const d of differences) map.set(d.element.id, d.mutation);
  return map;
}
