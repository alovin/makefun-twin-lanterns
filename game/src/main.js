// Twin Lanterns — game flow: levels, timer, scoring, input, overlays.
//
// The two panels share one generated street (scene.js); the right panel is
// painted with the level's mutations applied. Found differences get a gold
// ring on both panels. Everything is keyboard playable: arrows move a
// mirrored ring cursor, Enter marks it.

import {
  SCENE_W, SCENE_H, LEVELS, PALETTE,
  MISS_PENALTY_SECONDS, FIND_POINTS, HINT_COST_POINTS, TIME_BONUS_PER_SECOND,
  formatClock,
} from './theme.js';
import { buildScene, drawScene } from './scene.js';
import { chooseDifferences, hitTest, mutationMap } from './differences.js';
import { SoundBank } from './audio.js';

const $ = (id) => document.getElementById(id);
const canvasLeft = $('panel-left');
const canvasRight = $('panel-right');
const ctxLeft = canvasLeft.getContext('2d');
const ctxRight = canvasRight.getContext('2d');
const sound = new SoundBank();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  levelIndex: 0,
  seed: 1,
  scene: null,
  differences: [],
  mutations: new Map(),
  score: 0,
  streak: 0,
  hintsLeft: 0,
  timeLeft: 0,
  playing: false,
  finished: false,
  cursor: { x: SCENE_W / 2, y: SCENE_H / 2, visible: false },
  hint: null,        // { difference, until }
  misses: [],        // { x, y, until }
  lastTickSecond: -1,
  revealAll: false,
};

function startLevel(levelIndex, seed) {
  const level = LEVELS[levelIndex];
  state.levelIndex = levelIndex;
  state.seed = seed;
  state.scene = buildScene(seed);
  state.differences = chooseDifferences(state.scene, levelIndex, level.diffs, seed);
  state.mutations = mutationMap(state.differences);
  state.hintsLeft = level.hints;
  state.timeLeft = level.seconds;
  state.streak = 0;
  state.playing = true;
  state.finished = false;
  state.hint = null;
  state.misses = [];
  state.revealAll = false;
  state.lastTickSecond = -1;
  hideOverlay();
  setStatus(`Level ${levelIndex + 1} — ${level.label}. Find ${level.diffs} differences.`);
  updateHud();
}

function remaining() {
  return state.differences.filter((d) => !d.found).length;
}

function guess(x, y) {
  if (!state.playing || state.finished) return;
  sound.ensure();
  const hit = state.differences.find((d) => !d.found && hitTest(d, x, y));
  if (hit) {
    hit.found = true;
    hit.foundAt = performance.now();
    state.streak += 1;
    const points = FIND_POINTS + (state.streak - 1) * 20;
    state.score += points;
    if (state.hint && state.hint.difference === hit) state.hint = null;
    sound.found(state.streak);
    setStatus(`Found — ${hit.label}. +${points} points, ${remaining()} to go.`);
    if (remaining() === 0) levelClear();
  } else {
    const already = state.differences.find((d) => d.found && hitTest(d, x, y));
    if (already) {
      setStatus('That one is already ringed in gold.');
      return;
    }
    state.streak = 0;
    state.timeLeft = Math.max(0, state.timeLeft - MISS_PENALTY_SECONDS);
    state.misses.push({ x, y, until: performance.now() + 900 });
    sound.miss();
    setStatus(`No difference there. −${MISS_PENALTY_SECONDS} seconds.`);
    if (state.timeLeft <= 0) timeOut();
  }
  updateHud();
}

function useHint() {
  if (!state.playing || state.finished || state.hintsLeft <= 0) return;
  const open = state.differences.filter((d) => !d.found);
  if (!open.length) return;
  const pick = open[Math.floor(Math.random() * open.length)];
  state.hintsLeft -= 1;
  state.score = Math.max(0, state.score - HINT_COST_POINTS);
  state.hint = { difference: pick, until: performance.now() + 2400 };
  sound.hint();
  setStatus(`Hint: watch the pulsing ring — ${pick.label}.`);
  updateHud();
}

function levelClear() {
  state.finished = true;
  state.playing = false;
  const bonus = Math.ceil(state.timeLeft) * TIME_BONUS_PER_SECOND;
  state.score += bonus;
  sound.levelClear();
  const last = state.levelIndex >= LEVELS.length - 1;
  showOverlay(
    last ? 'Lantern master!' : `Level ${state.levelIndex + 1} clear`,
    last
      ? `All eight nights matched. Final score ${state.score}, including a ${bonus}-point time bonus. The twins can rest.`
      : `Every difference found with ${formatClock(state.timeLeft)} to spare. Time bonus +${bonus}. Score ${state.score}.`,
    last ? 'Play again' : 'Next level',
  );
  setStatus('Level clear.');
  updateHud();
}

function timeOut() {
  state.finished = true;
  state.playing = false;
  state.revealAll = true;
  sound.gameOver();
  showOverlay(
    'The lanterns dim…',
    `Time ran out with ${remaining()} difference${remaining() === 1 ? '' : 's'} still hiding. ` +
      'The teal rings show where they were. Score ' + state.score + '.',
    'Try this level again',
  );
  setStatus('Time out. Unfound differences are ringed in teal.');
  updateHud();
}

function showOverlay(title, body, mainLabel) {
  $('overlay-title').textContent = title;
  $('overlay-body').textContent = body;
  $('btn-overlay-main').textContent = mainLabel;
  $('overlay').hidden = false;
  $('btn-overlay-main').focus();
}

function hideOverlay() {
  $('overlay').hidden = true;
}

function setStatus(text) {
  $('status').textContent = text;
}

function updateHud() {
  $('stat-level').textContent = `${state.levelIndex + 1} / ${LEVELS.length}`;
  $('stat-left').textContent = String(remaining());
  $('stat-time').textContent = formatClock(state.timeLeft);
  $('stat-score').textContent = String(state.score);
  $('stat-streak').textContent = `×${Math.max(1, state.streak)}`;
  $('hint-count').textContent = `(${state.hintsLeft})`;
  $('btn-hint').disabled = state.hintsLeft <= 0 || !state.playing;
  $('stat-time').parentElement.classList.toggle('danger', state.playing && state.timeLeft <= 20);
}

// ---------------------------------------------------------------------------
// Painting: scene plus rings, hint pulse, miss marks and the cursor.
// ---------------------------------------------------------------------------

function drawPanel(ctx, mutations, now) {
  drawScene(ctx, state.scene, mutations);

  for (const d of state.differences) {
    if (d.found) drawRing(ctx, d, PALETTE.gold, now, d.foundAt);
    else if (state.revealAll) drawRing(ctx, d, PALETTE.teal, now, 0, true);
  }

  if (state.hint && now < state.hint.until) {
    const d = state.hint.difference;
    const pulse = 0.5 + 0.5 * Math.sin(now / 160);
    ctx.save();
    ctx.strokeStyle = PALETTE.teal;
    ctx.globalAlpha = 0.45 + pulse * 0.55;
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.arc(d.element.x, d.element.y, d.radius + 10 + pulse * 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const miss of state.misses) {
    if (now > miss.until) continue;
    const fade = (miss.until - now) / 900;
    ctx.save();
    ctx.strokeStyle = PALETTE.red;
    ctx.globalAlpha = Math.min(1, fade + 0.25);
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    const s = 11;
    ctx.beginPath();
    ctx.moveTo(miss.x - s, miss.y - s);
    ctx.lineTo(miss.x + s, miss.y + s);
    ctx.moveTo(miss.x + s, miss.y - s);
    ctx.lineTo(miss.x - s, miss.y + s);
    ctx.stroke();
    ctx.restore();
  }

  if (state.cursor.visible && state.playing) {
    ctx.save();
    ctx.strokeStyle = 'rgba(246,234,210,0.95)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(state.cursor.x, state.cursor.y, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(state.cursor.x, state.cursor.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawRing(ctx, d, colour, now, foundAt, dashed = false) {
  // A short pop when first found, then a steady double ring.
  const age = foundAt ? Math.min(1, (now - foundAt) / 380) : 1;
  const scale = 1.45 - 0.45 * (1 - Math.pow(1 - age, 3));
  const r = (d.radius + 7) * scale;
  ctx.save();
  ctx.translate(d.element.x, d.element.y);
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3.4;
  if (dashed) ctx.setLineDash([6, 5]);
  ctx.shadowColor = colour;
  ctx.shadowBlur = 9;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Main loop: timer + repaint (rings pulse, so repaint every frame).
// ---------------------------------------------------------------------------

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;

  if (state.playing && !state.finished) {
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    const whole = Math.ceil(state.timeLeft);
    if (whole !== state.lastTickSecond) {
      state.lastTickSecond = whole;
      if (whole <= 10 && whole > 0) sound.tick();
      updateHud();
    }
    if (state.timeLeft <= 0) timeOut();
  }
  state.misses = state.misses.filter((m) => now < m.until);

  drawPanel(ctxLeft, new Map(), now);
  drawPanel(ctxRight, state.mutations, now);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

function sceneCoords(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * SCENE_W,
    y: ((event.clientY - rect.top) / rect.height) * SCENE_H,
  };
}

for (const canvas of [canvasLeft, canvasRight]) {
  canvas.addEventListener('pointerdown', (event) => {
    const { x, y } = sceneCoords(canvas, event);
    state.cursor.x = x;
    state.cursor.y = y;
    guess(x, y);
  });
  canvas.addEventListener('pointermove', (event) => {
    const { x, y } = sceneCoords(canvas, event);
    state.cursor.x = x;
    state.cursor.y = y;
  });
}

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  const step = event.shiftKey ? 34 : 14;
  const moves = {
    arrowleft: [-step, 0],
    arrowright: [step, 0],
    arrowup: [0, -step],
    arrowdown: [0, step],
  };
  if (moves[key]) {
    event.preventDefault();
    state.cursor.visible = true;
    state.cursor.x = clamp(state.cursor.x + moves[key][0], 8, SCENE_W - 8);
    state.cursor.y = clamp(state.cursor.y + moves[key][1], 8, SCENE_H - 8);
  } else if ((key === 'enter' || key === ' ') && state.cursor.visible &&
             (event.target === document.body || event.target.tagName === 'CANVAS')) {
    event.preventDefault();
    guess(state.cursor.x, state.cursor.y);
  } else if (key === 'h') {
    useHint();
  } else if (key === 'n') {
    newScene();
  }
});

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function newScene() {
  sound.ensure();
  startLevel(state.levelIndex, Math.floor(Math.random() * 1e9));
}

$('btn-hint').addEventListener('click', useHint);
$('btn-new').addEventListener('click', newScene);
$('btn-sound').addEventListener('click', (event) => {
  const on = !sound.enabled;
  sound.setEnabled(on);
  event.currentTarget.textContent = on ? 'Sound on' : 'Sound off';
  event.currentTarget.setAttribute('aria-pressed', String(on));
  if (on) sound.hint();
});

$('btn-overlay-main').addEventListener('click', () => {
  const last = state.levelIndex >= LEVELS.length - 1;
  if (state.revealAll) {
    startLevel(state.levelIndex, Math.floor(Math.random() * 1e9));
  } else if (last) {
    state.score = 0;
    startLevel(0, Math.floor(Math.random() * 1e9));
  } else {
    startLevel(state.levelIndex + 1, Math.floor(Math.random() * 1e9));
  }
});
$('btn-overlay-again').addEventListener('click', () => {
  startLevel(state.levelIndex, Math.floor(Math.random() * 1e9));
});

// ---------------------------------------------------------------------------
// Boot, plus deterministic screenshot presets (?shot=cover|play|hint|win).
// ---------------------------------------------------------------------------

function boot() {
  const seed = Number(params.get('seed')) || 20261215;
  if (shot) {
    // Frozen, photogenic states for the dossier screenshots.
    const presets = {
      cover: { level: 3, found: 5, time: 96, score: 640, streak: 4 },
      play: { level: 1, found: 2, time: 121, score: 230, streak: 2 },
      hint: { level: 4, found: 3, time: 143, score: 470, streak: 1 },
      win: { level: 2, found: 7, time: 58, score: 980, streak: 5 },
    };
    const preset = presets[shot] ?? presets.cover;
    startLevel(preset.level, seed);
    state.differences.slice(0, preset.found).forEach((d, i) => {
      d.found = true;
      d.foundAt = performance.now() - 2000 - i * 100;
    });
    state.timeLeft = preset.time;
    state.score = preset.score;
    state.streak = preset.streak;
    state.playing = false; // freeze the clock for the camera
    if (shot === 'hint') {
      const open = state.differences.find((d) => !d.found);
      if (open) state.hint = { difference: open, until: performance.now() + 60_000 };
      state.hintsLeft = Math.max(0, state.hintsLeft - 1);
    }
    if (shot === 'win') {
      state.finished = true;
      showOverlay(
        `Level ${preset.level + 1} clear`,
        `Every difference found with ${formatClock(preset.time)} to spare. ` +
          `Time bonus +${preset.time * TIME_BONUS_PER_SECOND}. Score ${preset.score}.`,
        'Next level',
      );
    }
    setStatus(shot === 'cover'
      ? 'Five differences ringed in gold — three still hiding.'
      : $('status').textContent);
    updateHud();
    $('btn-hint').disabled = shot !== 'hint';
  } else {
    startLevel(0, Math.floor(Math.random() * 1e9));
  }
  requestAnimationFrame(frame);
}

boot();
