// Twin Lanterns — procedural festival street.
//
// buildScene(seed) returns a backdrop description plus a flat list of
// "elements": every lantern, window, flag, cat and boat that could differ
// between the two panels. drawScene(ctx, scene, mutations) paints the scene;
// mutations is a Map from element id to a mutation object (see
// differences.js). The left panel is drawn with an empty map, the right
// panel with the level's mutations, so both nights share one street.

import {
  SCENE_W, SCENE_H, LAYOUT, PALETTE, LANTERN_COLOURS, AWNING_COLOURS,
  makeRng, rngRange, rngInt, rngPick,
} from './theme.js';

let nextId = 1;
function el(kind, x, y, r, extra = {}) {
  return { id: nextId++, kind, x, y, r, z: 0, ...extra };
}

// ---------------------------------------------------------------------------
// Scene construction
// ---------------------------------------------------------------------------

export function buildScene(seed) {
  nextId = 1;
  const rng = makeRng(seed);
  const elements = [];
  const backdrop = { buildingsFar: [], buildingsNear: [], strings: [], stalls: [], trees: [] };

  // Stars.
  for (let i = 0; i < 74; i++) {
    const x = rngRange(rng, 8, SCENE_W - 8);
    const y = rngRange(rng, 8, 250);
    const big = rng() < 0.16;
    const star = el('star', x, y, big ? 15 : 11, {
      size: big ? rngRange(rng, 3.4, 4.6) : rngRange(rng, 1.4, 2.4),
      sparkle: big,
      z: 1,
    });
    elements.push(star);
  }

  // Moon, high left or right depending on the seed.
  const moon = {
    x: rng() < 0.5 ? rngRange(rng, 66, 110) : rngRange(rng, SCENE_W - 110, SCENE_W - 66),
    y: rngRange(rng, 52, 82),
    r: rngRange(rng, 26, 32),
  };
  backdrop.moon = moon;

  // Drifting clouds; one may cross the moon.
  for (let i = 0; i < 4; i++) {
    elements.push(el('cloud', rngRange(rng, 50, SCENE_W - 50), rngRange(rng, 34, 150), 30, {
      w: rngRange(rng, 62, 104),
      shade: rngRange(rng, 0.16, 0.3),
      z: 2,
    }));
  }

  // Firework bursts.
  const fireworkSpots = [
    [rngRange(rng, 120, 210), rngRange(rng, 62, 110)],
    [rngRange(rng, 350, 470), rngRange(rng, 48, 96)],
  ];
  for (const [x, y] of fireworkSpots) {
    elements.push(el('firework', x, y, 34, {
      colourIdx: rngInt(rng, 0, LANTERN_COLOURS.length - 1),
      rays: rngInt(rng, 12, 16),
      radius: rngRange(rng, 26, 36),
      phase: rngRange(rng, 0, Math.PI),
      z: 2,
    }));
  }

  // Kites with tails.
  for (let i = 0; i < 2; i++) {
    elements.push(el('kite', rngRange(rng, 90, SCENE_W - 90), rngRange(rng, 96, 168), 24, {
      colourIdx: rngInt(rng, 0, LANTERN_COLOURS.length - 1),
      tilt: rngRange(rng, -0.35, 0.35),
      size: rngRange(rng, 15, 20),
      z: 3,
    }));
  }

  // Far rooftops.
  let bx = -14;
  while (bx < SCENE_W + 10) {
    const w = rngRange(rng, 62, 104);
    const h = rngRange(rng, 66, 128);
    backdrop.buildingsFar.push({ x: bx, w, top: LAYOUT.skyBottom + 34 - h, h });
    bx += w + rngRange(rng, 2, 10);
  }

  // Near buildings with lit windows, shop signs, chimney smoke, roof cats.
  bx = -6;
  const catRoofs = [];
  while (bx < SCENE_W - 30) {
    const w = rngRange(rng, 86, 128);
    const h = rngRange(rng, 104, 158);
    const top = LAYOUT.streetTop - h + 26;
    const building = { x: bx, w, top, h, roofLift: rngRange(rng, 12, 20) };
    backdrop.buildingsNear.push(building);
    catRoofs.push(building);

    const cols = Math.max(2, Math.floor(w / 30));
    const rows = Math.max(2, Math.floor(h / 42));
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const wx = bx + 16 + c * ((w - 32) / Math.max(1, cols - 1 || 1));
        const wy = top + 30 + r * 38;
        if (wy > LAYOUT.streetTop - 34) continue;
        elements.push(el('window', wx, wy, 15, {
          w: 15, h: 21,
          lit: rng() < 0.72,
          curtains: rng() < 0.4,
          z: 5,
        }));
      }
    }

    // Vertical shop sign hanging off the building edge.
    if (rng() < 0.85) {
      elements.push(el('sign', bx + w - 9, top + rngRange(rng, 44, 66), 19, {
        colourIdx: rngInt(rng, 0, LANTERN_COLOURS.length - 1),
        glyphs: rngInt(rng, 2, 3),
        seed: rngInt(rng, 1, 9999),
        z: 7,
      }));
    }

    // Chimney with smoke puffs.
    if (rng() < 0.7) {
      const cx = bx + rngRange(rng, 14, w - 14);
      building.chimneyX = cx;
      for (let p = 0; p < 3; p++) {
        elements.push(el('smoke', cx + p * 7, top - building.roofLift - 12 - p * 13, 16, {
          size: 7 + p * 3.4,
          shade: 0.2 + p * 0.05,
          z: 4,
        }));
      }
    }
    bx += w + rngRange(rng, 4, 14);
  }

  // Two cats sitting on rooftops.
  const catPicks = [catRoofs[0], catRoofs[catRoofs.length - 1]].filter(Boolean);
  for (const roof of catPicks) {
    elements.push(el('cat', roof.x + roof.w * rngRange(rng, 0.3, 0.7), roof.top - roof.roofLift + 4, 20, {
      flip: rng() < 0.5 ? 1 : -1,
      tailUp: rng() < 0.6,
      z: 8,
    }));
  }

  // Lantern strings sagging across the street.
  const stringDefs = [
    { x0: 6, y0: 196, x1: SCENE_W - 6, y1: 182, sag: 44, count: 9 },
    { x0: 20, y0: 262, x1: SCENE_W - 26, y1: 274, sag: 38, count: 8 },
    { x0: 60, y0: 322, x1: SCENE_W - 54, y1: 312, sag: 30, count: 7 },
  ];
  for (const def of stringDefs) {
    backdrop.strings.push(def);
    for (let i = 0; i < def.count; i++) {
      const t = (i + 0.5) / def.count;
      const p = stringPoint(def, t);
      elements.push(el('lantern', p.x, p.y + 17, 19, {
        colourIdx: rngInt(rng, 0, LANTERN_COLOURS.length - 1),
        size: rngRange(rng, 12.5, 16),
        shape: rng() < 0.45 ? 'round' : 'oval',
        drop: 17,
        z: 10,
      }));
    }
  }

  // Bunting flags between two poles over the stalls.
  const bunt = { x0: 34, y0: 348, x1: SCENE_W - 34, y1: 342, sag: 26, count: 11 };
  backdrop.bunting = bunt;
  for (let i = 0; i < bunt.count; i++) {
    const t = (i + 0.5) / bunt.count;
    const p = stringPoint(bunt, t);
    elements.push(el('flag', p.x, p.y + 9, 14, {
      colourIdx: rngInt(rng, 0, LANTERN_COLOURS.length - 1),
      z: 9,
    }));
  }

  // Market stalls along the street.
  const stallXs = [26, 206, 386];
  for (const sx of stallXs) {
    const stall = { x: sx, w: 148, counterY: LAYOUT.streetTop + 34 };
    backdrop.stalls.push(stall);
    elements.push(el('awning', sx + stall.w / 2, LAYOUT.streetTop - 6, 30, {
      w: stall.w,
      colourIdx: rngInt(rng, 0, AWNING_COLOURS.length - 1),
      z: 11,
    }));
    // Goods on the counter: drums, jars, melons, stacked boxes.
    const goods = ['drum', 'jar', 'melon', 'box'];
    for (let g = 0; g < 4; g++) {
      const kind = goods[(g + rngInt(rng, 0, 3)) % goods.length];
      elements.push(el(kind, sx + 24 + g * 34, stall.counterY - 12, 17, {
        colourIdx: rngInt(rng, 0, LANTERN_COLOURS.length - 1),
        size: rngRange(rng, 11, 14),
        z: 12,
      }));
    }
    // A paper umbrella leaning by the stall.
    elements.push(el('umbrella', sx + stall.w - 14, stall.counterY - 26, 22, {
      colourIdx: rngInt(rng, 0, LANTERN_COLOURS.length - 1),
      tilt: rngRange(rng, -0.22, 0.22),
      z: 12,
    }));
  }

  // Blossom trees framing the street.
  for (const tx of [16, SCENE_W - 16]) {
    backdrop.trees.push({ x: tx });
    for (let i = 0; i < 5; i++) {
      elements.push(el('blossom', tx + rngRange(rng, -26, 26), rngRange(rng, 250, 348), 22, {
        size: rngRange(rng, 17, 27),
        deep: rng() < 0.5,
        seed: rngInt(rng, 1, 9999),
        z: 9,
      }));
    }
  }

  // Bridge lamps.
  for (const lx of [96, 218, 342, 464]) {
    elements.push(el('lamp', lx, LAYOUT.bridgeY - 26, 18, {
      colourIdx: rngInt(rng, 0, LANTERN_COLOURS.length - 1),
      z: 13,
    }));
  }

  // Boats on the river, each with a stern lantern.
  for (const [boatX, flip] of [[128, 1], [408, -1]]) {
    elements.push(el('boat', boatX, LAYOUT.riverTop + 34, 30, {
      flip,
      colourIdx: rngInt(rng, 0, LANTERN_COLOURS.length - 1),
      z: 14,
    }));
  }

  // Light streaks reflected in the water.
  for (let i = 0; i < 9; i++) {
    elements.push(el('reflection', rngRange(rng, 30, SCENE_W - 30), rngRange(rng, LAYOUT.riverTop + 12, SCENE_H - 14), 16, {
      colourIdx: rngInt(rng, 0, LANTERN_COLOURS.length - 1),
      w: rngRange(rng, 22, 44),
      z: 13,
    }));
  }

  elements.sort((a, b) => a.z - b.z);
  return { seed, backdrop, elements };
}

// Point on a sagging string (quadratic bezier, control point dropped by sag).
export function stringPoint(def, t) {
  const cx = (def.x0 + def.x1) / 2;
  const cy = Math.max(def.y0, def.y1) + def.sag * 2;
  const mt = 1 - t;
  return {
    x: mt * mt * def.x0 + 2 * mt * t * cx + t * t * def.x1,
    y: mt * mt * def.y0 + 2 * mt * t * cy + t * t * def.y1,
  };
}

// ---------------------------------------------------------------------------
// Painting
// ---------------------------------------------------------------------------

export function drawScene(ctx, scene, mutations = new Map()) {
  const { backdrop, elements } = scene;
  drawSky(ctx, backdrop);
  let rooftopsDrawn = false;
  for (const element of elements) {
    // Buildings, strings and trunks sit between the sky layer (z <= 3)
    // and everything attached to them (windows, lanterns, blossom).
    if (!rooftopsDrawn && element.z > 3) {
      drawRooftops(ctx, backdrop);
      rooftopsDrawn = true;
    }
    const mutation = mutations.get(element.id);
    if (mutation && mutation.type === 'hide') continue;
    drawElement(ctx, element, mutation);
  }
  if (!rooftopsDrawn) drawRooftops(ctx, backdrop);
  drawStreetAndRiver(ctx, backdrop, elements, mutations);
  drawVignette(ctx);
}

function drawSky(ctx, backdrop) {
  const sky = ctx.createLinearGradient(0, 0, 0, LAYOUT.streetTop);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.45, PALETTE.skyMid);
  sky.addColorStop(0.8, PALETTE.skyLow);
  sky.addColorStop(1, PALETTE.skyGlow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, SCENE_W, LAYOUT.streetTop + 30);

  // Moon with a soft halo and a couple of craters.
  const { moon } = backdrop;
  const halo = ctx.createRadialGradient(moon.x, moon.y, moon.r * 0.4, moon.x, moon.y, moon.r * 3.1);
  halo.addColorStop(0, 'rgba(247,232,195,0.5)');
  halo.addColorStop(1, 'rgba(247,232,195,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(moon.x - moon.r * 3.2, moon.y - moon.r * 3.2, moon.r * 6.4, moon.r * 6.4);
  ctx.fillStyle = PALETTE.moon;
  ctx.beginPath();
  ctx.arc(moon.x, moon.y, moon.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.moonShade;
  for (const [dx, dy, r] of [[-0.32, -0.18, 0.16], [0.24, 0.3, 0.2], [0.42, -0.34, 0.11]]) {
    ctx.beginPath();
    ctx.arc(moon.x + dx * moon.r, moon.y + dy * moon.r, r * moon.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRooftops(ctx, backdrop) {
  // Far silhouettes.
  ctx.fillStyle = PALETTE.wallFar;
  for (const b of backdrop.buildingsFar) ctx.fillRect(b.x, b.top + 12, b.w, b.h);
  ctx.fillStyle = PALETTE.roofFar;
  for (const b of backdrop.buildingsFar) roofPath(ctx, b.x - 4, b.top + 14, b.w + 8, 15);

  // Near buildings: walls, tiled roofs, chimneys.
  for (const b of backdrop.buildingsNear) {
    ctx.fillStyle = PALETTE.wallNear;
    ctx.fillRect(b.x, b.top, b.w, LAYOUT.streetTop + 40 - b.top);
    ctx.fillStyle = 'rgba(255,217,122,0.05)';
    ctx.fillRect(b.x, b.top, b.w, 26);
    ctx.fillStyle = PALETTE.roofNear;
    roofPath(ctx, b.x - 7, b.top + 4, b.w + 14, b.roofLift + 8);
    // Roof tile ridges.
    ctx.strokeStyle = 'rgba(140,110,200,0.35)';
    ctx.lineWidth = 1.4;
    for (let i = 1; i < 5; i++) {
      const tx = b.x + (b.w / 5) * i;
      ctx.beginPath();
      ctx.moveTo(tx, b.top - b.roofLift + 6);
      ctx.lineTo(tx - 3, b.top + 8);
      ctx.stroke();
    }
    if (b.chimneyX) {
      ctx.fillStyle = PALETTE.roofNear;
      ctx.fillRect(b.chimneyX - 5, b.top - b.roofLift - 12, 10, 16);
    }
  }

  // Lantern strings and bunting lines (the bulbs/flags are elements).
  ctx.strokeStyle = 'rgba(246,234,210,0.4)';
  ctx.lineWidth = 1.3;
  for (const def of [...backdrop.strings, backdrop.bunting]) {
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const p = stringPoint(def, i / 24);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }

  // Tree trunks behind the blossom clusters.
  ctx.strokeStyle = PALETTE.treeTrunk;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  for (const tree of backdrop.trees) {
    ctx.beginPath();
    ctx.moveTo(tree.x, LAYOUT.streetTop + 44);
    ctx.quadraticCurveTo(tree.x + (tree.x < SCENE_W / 2 ? 8 : -8), 330, tree.x, 262);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(tree.x, 320);
    ctx.quadraticCurveTo(tree.x + (tree.x < SCENE_W / 2 ? 30 : -30), 300, tree.x + (tree.x < SCENE_W / 2 ? 42 : -42), 282);
    ctx.stroke();
    ctx.lineWidth = 9;
  }
}

function roofPath(ctx, x, y, w, lift) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + w * 0.16, y - lift, x + w / 2, y - lift);
  ctx.quadraticCurveTo(x + w * 0.84, y - lift, x + w, y);
  ctx.quadraticCurveTo(x + w * 0.84, y - lift * 0.32, x + w / 2, y - lift * 0.3);
  ctx.quadraticCurveTo(x + w * 0.16, y - lift * 0.32, x, y);
  ctx.closePath();
  ctx.fill();
}

function drawStreetAndRiver(ctx, backdrop, elements, mutations) {
  // Street surface with cobble hints; stall counters sit on it.
  const street = ctx.createLinearGradient(0, LAYOUT.streetTop, 0, LAYOUT.riverTop);
  street.addColorStop(0, PALETTE.streetEdge);
  street.addColorStop(1, PALETTE.street);
  ctx.fillStyle = street;
  ctx.fillRect(0, LAYOUT.streetTop + 26, SCENE_W, LAYOUT.riverTop - LAYOUT.streetTop - 26);
  ctx.strokeStyle = 'rgba(246,234,210,0.09)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.moveTo(0, LAYOUT.streetTop + 34 + i * 8);
    ctx.lineTo(SCENE_W, LAYOUT.streetTop + 34 + i * 8);
    ctx.stroke();
  }

  // Stall counters and posts (awnings and goods are elements, drawn earlier
  // in z order — redraw counters first would hide goods, so counters are
  // painted here and goods re-stroked by their own outlines).
  for (const stall of backdrop.stalls) {
    ctx.fillStyle = '#1d1236';
    ctx.fillRect(stall.x + 4, stall.counterY, stall.w - 8, 26);
    ctx.fillStyle = '#4a2f1d';
    ctx.fillRect(stall.x, stall.counterY - 4, stall.w, 7);
    ctx.fillStyle = '#120b26';
    ctx.fillRect(stall.x + 6, LAYOUT.streetTop - 16, 5, stall.counterY - LAYOUT.streetTop + 16);
    ctx.fillRect(stall.x + stall.w - 11, LAYOUT.streetTop - 16, 5, stall.counterY - LAYOUT.streetTop + 16);
  }

  // River.
  const river = ctx.createLinearGradient(0, LAYOUT.riverTop, 0, SCENE_H);
  river.addColorStop(0, PALETTE.riverTop);
  river.addColorStop(1, PALETTE.riverBottom);
  ctx.fillStyle = river;
  ctx.fillRect(0, LAYOUT.riverTop, SCENE_W, SCENE_H - LAYOUT.riverTop);

  // Arched bridge over the waterline.
  ctx.fillStyle = PALETTE.bridge;
  ctx.beginPath();
  ctx.moveTo(0, LAYOUT.bridgeY + 16);
  ctx.quadraticCurveTo(SCENE_W / 2, LAYOUT.bridgeY - 26, SCENE_W, LAYOUT.bridgeY + 16);
  ctx.lineTo(SCENE_W, LAYOUT.riverTop + 8);
  ctx.quadraticCurveTo(SCENE_W / 2, LAYOUT.bridgeY + 2, 0, LAYOUT.riverTop + 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.bridgeRail;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, LAYOUT.bridgeY + 8);
  ctx.quadraticCurveTo(SCENE_W / 2, LAYOUT.bridgeY - 34, SCENE_W, LAYOUT.bridgeY + 8);
  ctx.stroke();
  ctx.lineWidth = 2;
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const x = t * SCENE_W;
    const y = LAYOUT.bridgeY + 8 - Math.sin(t * Math.PI) * 21;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 12);
    ctx.stroke();
  }

  // River elements (reflections, boats) and bridge lamps were already drawn
  // in the element pass; paint them again so they sit above the water.
  for (const element of elements) {
    if (element.z < 13) continue;
    const mutation = mutations.get(element.id);
    if (mutation && mutation.type === 'hide') continue;
    drawElement(ctx, element, mutation);
  }
}

function drawVignette(ctx) {
  const v = ctx.createRadialGradient(SCENE_W / 2, SCENE_H / 2, SCENE_H * 0.42, SCENE_W / 2, SCENE_H / 2, SCENE_H * 0.86);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(5,2,14,0.42)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, SCENE_W, SCENE_H);
}

// ---------------------------------------------------------------------------
// Element painters. A mutation may carry: type 'colour' (colourIdx),
// 'grow' (scale), 'shift' (dx, dy), 'light' (toggle lit), 'flip'.
// ---------------------------------------------------------------------------

function colourOf(element, mutation) {
  const idx = mutation && mutation.type === 'colour' ? mutation.colourIdx : element.colourIdx;
  return LANTERN_COLOURS[((idx % LANTERN_COLOURS.length) + LANTERN_COLOURS.length) % LANTERN_COLOURS.length];
}

function drawElement(ctx, element, mutation) {
  ctx.save();
  let { x, y } = element;
  if (mutation && mutation.type === 'shift') {
    x += mutation.dx;
    y += mutation.dy;
  }
  ctx.translate(x, y);
  if (mutation && mutation.type === 'grow') ctx.scale(mutation.scale, mutation.scale);
  if (mutation && mutation.type === 'flip') ctx.scale(-1, 1);

  const paint = PAINTERS[element.kind];
  if (paint) paint(ctx, element, mutation);
  ctx.restore();
}

function glowDot(ctx, r, colour, alpha = 0.55) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, colour);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const PAINTERS = {
  star(ctx, e) {
    ctx.fillStyle = 'rgba(255,244,214,0.95)';
    ctx.beginPath();
    ctx.arc(0, 0, e.size, 0, Math.PI * 2);
    ctx.fill();
    if (e.sparkle) {
      ctx.strokeStyle = 'rgba(255,244,214,0.75)';
      ctx.lineWidth = 1.3;
      const s = e.size * 3.1;
      ctx.beginPath();
      ctx.moveTo(-s, 0); ctx.lineTo(s, 0);
      ctx.moveTo(0, -s); ctx.lineTo(0, s);
      ctx.stroke();
    }
  },

  cloud(ctx, e) {
    ctx.fillStyle = `rgba(214,196,235,${e.shade})`;
    const w = e.w;
    for (const [dx, dy, r] of [[-w * 0.28, 4, w * 0.24], [0, -4, w * 0.3], [w * 0.3, 5, w * 0.22]]) {
      ctx.beginPath();
      ctx.ellipse(dx, dy, r, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  firework(ctx, e, m) {
    const colour = colourOf(e, m);
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < e.rays; i++) {
      const a = e.phase + (i / e.rays) * Math.PI * 2;
      const r0 = e.radius * 0.34;
      const r1 = e.radius * (i % 2 ? 0.82 : 1);
      ctx.globalAlpha = i % 2 ? 0.65 : 0.95;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r1, Math.sin(a) * r1, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    glowDot(ctx, e.radius * 1.15, colour, 0.28);
  },

  kite(ctx, e, m) {
    ctx.rotate(e.tilt);
    const s = e.size;
    const colour = colourOf(e, m);
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.72, 0);
    ctx.lineTo(0, s * 1.25);
    ctx.lineTo(-s * 0.72, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.72, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(246,234,210,0.8)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, s * 1.25);
    ctx.quadraticCurveTo(s * 0.7, s * 2, s * 0.1, s * 2.8);
    ctx.stroke();
    for (let i = 1; i <= 3; i++) {
      ctx.fillStyle = LANTERN_COLOURS[(e.colourIdx + i * 2) % LANTERN_COLOURS.length];
      ctx.beginPath();
      ctx.arc(s * 0.34 * Math.sin(i * 1.4), s * (1.25 + i * 0.52), 3, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  window(ctx, e, m) {
    const lit = m && m.type === 'light' ? !e.lit : e.lit;
    ctx.fillStyle = '#0d0820';
    ctx.fillRect(-e.w / 2 - 2, -e.h / 2 - 2, e.w + 4, e.h + 4);
    if (lit) glowDot(ctx, 26, 'rgba(255,201,77,0.9)', 0.4);
    ctx.fillStyle = lit ? PALETTE.windowLit : PALETTE.windowDark;
    ctx.fillRect(-e.w / 2, -e.h / 2, e.w, e.h);
    if (lit && e.curtains) {
      ctx.fillStyle = 'rgba(181,52,60,0.85)';
      ctx.fillRect(-e.w / 2, -e.h / 2, 4, e.h);
      ctx.fillRect(e.w / 2 - 4, -e.h / 2, 4, e.h);
    }
    ctx.strokeStyle = 'rgba(13,8,32,0.8)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -e.h / 2); ctx.lineTo(0, e.h / 2);
    ctx.moveTo(-e.w / 2, 0); ctx.lineTo(e.w / 2, 0);
    ctx.stroke();
  },

  sign(ctx, e, m) {
    const colour = colourOf(e, m);
    glowDot(ctx, 30, colour, 0.4);
    ctx.fillStyle = colour;
    roundRect(ctx, -10, -26, 20, 52, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,200,0.9)';
    ctx.lineWidth = 1.6;
    roundRect(ctx, -7.5, -23.5, 15, 47, 4);
    ctx.stroke();
    // Brush-stroke glyphs, seeded so both panels match.
    const rng = makeRng(e.seed);
    ctx.strokeStyle = '#fff3d6';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let g = 0; g < e.glyphs; g++) {
      const gy = -16 + g * 16;
      for (let s = 0; s < 3; s++) {
        ctx.beginPath();
        ctx.moveTo(rngRange(rng, -4.5, 0), gy + rngRange(rng, -4, 4));
        ctx.lineTo(rngRange(rng, 0, 4.5), gy + rngRange(rng, -4, 4));
        ctx.stroke();
      }
    }
  },

  smoke(ctx, e) {
    ctx.fillStyle = `rgba(205,192,228,${e.shade})`;
    ctx.beginPath();
    ctx.arc(0, 0, e.size, 0, Math.PI * 2);
    ctx.arc(e.size * 0.55, e.size * 0.3, e.size * 0.7, 0, Math.PI * 2);
    ctx.fill();
  },

  cat(ctx, e) {
    ctx.scale(e.flip, 1);
    ctx.fillStyle = '#0b0620';
    // Body and head.
    ctx.beginPath();
    ctx.ellipse(0, 2, 11, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(9, -6, 6.4, 0, Math.PI * 2);
    ctx.fill();
    // Ears.
    for (const dx of [4.5, 12]) {
      ctx.beginPath();
      ctx.moveTo(dx - 2.6, -10);
      ctx.lineTo(dx, -16.5);
      ctx.lineTo(dx + 3, -10.4);
      ctx.closePath();
      ctx.fill();
    }
    // Tail, up or curled.
    ctx.strokeStyle = '#0b0620';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, 5);
    if (e.tailUp) ctx.quadraticCurveTo(-19, 0, -17, -13);
    else ctx.quadraticCurveTo(-20, 9, -8, 11);
    ctx.stroke();
    // One amber eye.
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(11.5, -6.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
  },

  lantern(ctx, e, m) {
    const colour = colourOf(e, m);
    const s = e.size;
    // Drop string from the line above.
    ctx.strokeStyle = 'rgba(246,234,210,0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -e.drop);
    ctx.lineTo(0, -s * 0.92);
    ctx.stroke();
    glowDot(ctx, s * 2.5, colour, 0.5);
    const ry = e.shape === 'round' ? s * 0.92 : s * 1.18;
    const body = ctx.createRadialGradient(-s * 0.3, -ry * 0.3, s * 0.15, 0, 0, s * 1.25);
    body.addColorStop(0, '#fff3d6');
    body.addColorStop(0.35, colour);
    body.addColorStop(1, shade(colour, -46));
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, s, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // Ribs.
    ctx.strokeStyle = 'rgba(60,16,20,0.35)';
    ctx.lineWidth = 1.1;
    for (const f of [-0.62, -0.3, 0, 0.3, 0.62]) {
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.abs(s * f) + 0.6, ry * 0.985, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Caps and tassel.
    ctx.fillStyle = '#5a3418';
    ctx.fillRect(-s * 0.34, -ry - 3, s * 0.68, 4.5);
    ctx.fillRect(-s * 0.34, ry - 1.5, s * 0.68, 4.5);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.6;
    for (const dx of [-3.4, 0, 3.4]) {
      ctx.beginPath();
      ctx.moveTo(dx, ry + 3);
      ctx.lineTo(dx * 1.25, ry + 13);
      ctx.stroke();
    }
  },

  flag(ctx, e, m) {
    ctx.fillStyle = colourOf(e, m);
    ctx.beginPath();
    ctx.moveTo(-9, -9);
    ctx.lineTo(9, -9);
    ctx.lineTo(0, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.moveTo(-9, -9);
    ctx.lineTo(0, -9);
    ctx.lineTo(0, 11);
    ctx.closePath();
    ctx.fill();
  },

  awning(ctx, e, m) {
    const pair = AWNING_COLOURS[(m && m.type === 'colour' ? m.colourIdx : e.colourIdx) % AWNING_COLOURS.length];
    const w = e.w;
    const stripes = 8;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = pair[i % 2];
      const x0 = -w / 2 + (w / stripes) * i;
      ctx.beginPath();
      ctx.moveTo(x0 + 6, -20);
      ctx.lineTo(x0 + w / stripes + 6, -20);
      ctx.lineTo(x0 + w / stripes, 4);
      ctx.lineTo(x0, 4);
      ctx.closePath();
      ctx.fill();
    }
    // Scalloped valance.
    ctx.fillStyle = pair[0];
    for (let i = 0; i < stripes; i++) {
      const cx = -w / 2 + (w / stripes) * (i + 0.5);
      ctx.beginPath();
      ctx.arc(cx, 4, w / stripes / 2, 0, Math.PI);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(20,10,30,0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 6, -20);
    ctx.lineTo(w / 2 + 6, -20);
    ctx.stroke();
  },

  drum(ctx, e, m) {
    const colour = colourOf(e, m);
    const s = e.size;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(0, 0, s, s * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f3e2c7';
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.62, s * 0.86, s * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,52,24,0.8)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, s, s * 0.82, 0, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = '#5a3418';
    for (const a of [0.25, 0.5, 0.75]) {
      ctx.beginPath();
      ctx.arc(Math.cos(a * Math.PI) * s * 0.92, Math.sin(a * Math.PI) * s * 0.72, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  jar(ctx, e, m) {
    const colour = colourOf(e, m);
    const s = e.size;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(-s * 0.42, -s);
    ctx.quadraticCurveTo(-s * 0.95, -s * 0.2, -s * 0.72, s * 0.7);
    ctx.quadraticCurveTo(0, s * 1.05, s * 0.72, s * 0.7);
    ctx.quadraticCurveTo(s * 0.95, -s * 0.2, s * 0.42, -s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.34, -s * 0.1, s * 0.18, s * 0.44, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3418';
    ctx.fillRect(-s * 0.48, -s - 4, s * 0.96, 5);
  },

  melon(ctx, e, m) {
    const s = e.size;
    const ripe = m && m.type === 'colour';
    ctx.fillStyle = ripe ? '#e5484d' : '#2e7d4f';
    ctx.beginPath();
    ctx.ellipse(0, 0, s, s * 0.84, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ripe ? 'rgba(255,214,214,0.8)' : 'rgba(16,60,34,0.75)';
    ctx.lineWidth = 2;
    for (const f of [-0.55, -0.2, 0.2, 0.55]) {
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.abs(s * f) + 1, s * 0.82, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#5a3418';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.84);
    ctx.quadraticCurveTo(3, -s * 1.12, 7, -s * 1.05);
    ctx.stroke();
  },

  box(ctx, e, m) {
    const colour = colourOf(e, m);
    const s = e.size;
    ctx.fillStyle = shade(colour, -30);
    ctx.fillRect(-s, -s * 0.4, s * 2, s * 1.3);
    ctx.fillStyle = colour;
    ctx.fillRect(-s * 0.82, -s * 1.05, s * 1.64, s * 0.72);
    ctx.strokeStyle = 'rgba(255,240,200,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.05); ctx.lineTo(0, s * 0.9);
    ctx.moveTo(-s * 0.82, -s * 0.68); ctx.lineTo(s * 0.82, -s * 0.68);
    ctx.stroke();
  },

  umbrella(ctx, e, m) {
    ctx.rotate(e.tilt);
    const colour = colourOf(e, m);
    ctx.strokeStyle = '#3a2410';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 30);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? shade(colour, -34) : colour;
      const a0 = Math.PI + (i / 6) * Math.PI;
      const a1 = Math.PI + ((i + 1) / 6) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.arc(0, -6, 27, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(0, -34, 3, 0, Math.PI * 2);
    ctx.fill();
  },

  blossom(ctx, e, m) {
    const rng = makeRng(e.seed);
    const base = m && m.type === 'colour'
      ? (e.deep ? PALETTE.blossom : PALETTE.blossomDeep)
      : (e.deep ? PALETTE.blossomDeep : PALETTE.blossom);
    for (let i = 0; i < 9; i++) {
      const a = rngRange(rng, 0, Math.PI * 2);
      const d = rngRange(rng, 0, e.size * 0.72);
      ctx.fillStyle = i % 3 ? base : shade(base, 26);
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d * 0.8, rngRange(rng, e.size * 0.34, e.size * 0.52), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  },

  lamp(ctx, e, m) {
    const colour = colourOf(e, m);
    ctx.strokeStyle = '#120b26';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.lineTo(0, 4);
    ctx.stroke();
    glowDot(ctx, 34, colour, 0.55);
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(0, -6, 10.5, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,243,214,0.85)';
    ctx.beginPath();
    ctx.ellipse(-3, -10, 3.6, 5.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#120b26';
    ctx.fillRect(-6, -21, 12, 4);
  },

  boat(ctx, e, m) {
    ctx.scale(e.flip, 1);
    const colour = colourOf(e, m);
    // Hull.
    ctx.fillStyle = '#241239';
    ctx.beginPath();
    ctx.moveTo(-44, 0);
    ctx.quadraticCurveTo(-30, 15, 0, 16);
    ctx.quadraticCurveTo(34, 15, 46, -4);
    ctx.lineTo(38, -4);
    ctx.quadraticCurveTo(0, 6, -36, -2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.bridgeRail;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-44, 0);
    ctx.quadraticCurveTo(0, 9, 46, -4);
    ctx.stroke();
    // Canopy.
    ctx.fillStyle = '#3c2860';
    ctx.beginPath();
    ctx.moveTo(-20, -2);
    ctx.quadraticCurveTo(0, -24, 22, -2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(246,234,210,0.35)';
    ctx.lineWidth = 1.2;
    for (const dx of [-12, 0, 12]) {
      ctx.beginPath();
      ctx.moveTo(dx, -3);
      ctx.quadraticCurveTo(dx * 0.7, -16, dx * 0.4, -21 + Math.abs(dx) * 0.35);
      ctx.stroke();
    }
    // Stern lantern on a pole.
    ctx.strokeStyle = '#120b26';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(38, -4);
    ctx.lineTo(42, -26);
    ctx.stroke();
    ctx.save();
    ctx.translate(42, -31);
    glowDot(ctx, 26, colour, 0.55);
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8.5, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,243,214,0.85)';
    ctx.beginPath();
    ctx.ellipse(-2.4, -3, 2.8, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Wake.
    ctx.strokeStyle = 'rgba(160,190,255,0.35)';
    ctx.lineWidth = 1.6;
    for (const [dy, w] of [[20, 52], [26, 38]]) {
      ctx.beginPath();
      ctx.moveTo(-w, dy);
      ctx.quadraticCurveTo(0, dy + 4, w, dy);
      ctx.stroke();
    }
  },

  reflection(ctx, e, m) {
    const colour = colourOf(e, m);
    ctx.fillStyle = colour;
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = 0.34 - i * 0.09;
      const w = e.w * (1 - i * 0.24);
      roundRect(ctx, -w / 2 + (i % 2 ? 3 : -3), i * 6 - 6, w, 3.2, 1.6);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  },
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// Lighten (positive amount) or darken a #rrggbb colour.
export function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + amount);
  const g = clamp(((n >> 8) & 0xff) + amount);
  const b = clamp((n & 0xff) + amount);
  return `rgb(${r},${g},${b})`;
}
