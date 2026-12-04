// WRECKLIGHT entry point: the fixed-step loop, screens, sound and the
// ?seed= / ?shot= hooks the screenshots use.

import { BEST_KEY, STEP } from './config.js';
import { attachInput, clearPressed, createInput } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { SCREENS, createWorld, dock, stepWorld, toggleTow } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;
const shotName = params.get('shot');

let world = shotName ? stageShot(shotName, seed) : createWorld(seed);
try {
  world.best = Number(localStorage.getItem(BEST_KEY) || '0') || 0;
} catch {
  world.best = 0;
}

const input = createInput();
attachInput(input, canvas);

// --- tiny synthesized sounds: no audio files, nothing fetched ---
let audioCtx = null;
let muted = false;
function beep(freq, duration, type, gain) {
  if (muted || !audioCtx) return;
  try {
    const osc = audioCtx.createOscillator();
    const amp = audioCtx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain || 0.08, audioCtx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(amp);
    amp.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch {
    // Sound is garnish; a failure here must never stop the game.
  }
}
function ensureAudio() {
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      audioCtx = null;
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
}

function handleEvents() {
  for (const event of world.events) {
    if (event.kind === 'discover') beep(880, 0.25, 'sine', 0.09);
    else if (event.kind === 'salvage') beep(660, 0.18, 'triangle', 0.1);
    else if (event.kind === 'tow-attach') beep(220, 0.15, 'square', 0.06);
    else if (event.kind === 'hit' || event.kind === 'flare-burn') beep(140, 0.2, 'sawtooth', 0.07);
    else if (event.kind === 'mission-won') { beep(523, 0.3, 'sine', 0.1); beep(784, 0.4, 'sine', 0.1); }
    else if (event.kind === 'mission-lost') beep(110, 0.6, 'sawtooth', 0.08);
  }
  world.events.length = 0;
}

function nearestSiteToPoint(wx, wy, range) {
  let bestSite = null;
  let bestDist = range;
  for (const site of world.sites) {
    if (site.recovered) continue;
    const d = Math.hypot(site.x - wx, site.y - wy);
    if (d < bestDist) { bestDist = d; bestSite = site; }
  }
  return bestSite;
}

function startGame() {
  ensureAudio();
  const best = world.best;
  world = createWorld(seed);
  world.best = best;
  world.screen = SCREENS.PLAY;
}

function frame() {
  // One-shot actions.
  if (input.pressed.mute) muted = !muted;
  if (world.screen === SCREENS.TITLE && (input.pressed.start || input.mouse.clicked)) {
    startGame();
  } else if (world.screen === SCREENS.PLAY && input.pressed.pause) {
    world.screen = SCREENS.PAUSE;
  } else if (world.screen === SCREENS.PAUSE && input.pressed.pause) {
    world.screen = SCREENS.PLAY;
  } else if (world.screen === SCREENS.END && input.pressed.restart) {
    startGame();
  }
  if (world.screen === SCREENS.PLAY) {
    if (input.pressed.tow) {
      const message = toggleTow(world);
      if (message) world.log.push({ time: world.time, text: message });
      if (message) beep(220, 0.15, 'square', 0.06);
    }
    if (input.pressed.dock) {
      const message = dock(world);
      if (message) world.log.push({ time: world.time, text: message });
      if (message) beep(330, 0.2, 'triangle', 0.09);
    }
    if (input.mouse.clicked) {
      // Click a site on the map to set it as the nav target.
      const camX = Math.max(0, Math.min(3200 - 1280, world.tug.x - 640));
      const camY = Math.max(0, Math.min(2000 - 800, world.tug.y - 400));
      const site = nearestSiteToPoint(input.mouse.x + camX, input.mouse.y + camY, 60);
      if (site) world.navTarget = site;
    }
  }
  clearPressed(input);

  stepWorld(world, input.held);
  handleEvents();

  if (world.screen === SCREENS.END && world.result && world.result.won) {
    const best = Math.max(world.best, world.result.credits);
    if (best !== world.best) {
      world.best = best;
      try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* private mode */ }
    }
  }

  render(ctx, world);
  if (shotName) window.__shotReady = true;
}

// Fixed 1/60 s steps, decoupled from the display rate.
let accumulator = 0;
let last = performance.now();
function loop(now) {
  accumulator += Math.min(0.25, (now - last) / 1000);
  last = now;
  while (accumulator >= STEP) {
    frame();
    accumulator -= STEP;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
