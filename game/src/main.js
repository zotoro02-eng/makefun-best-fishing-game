// Duskwater — a golden-hour fishing day. Hold and release to cast, press when a fish bites,
// hold to reel it in against the tension needle, then sell the day's catch and buy better
// gear before the sun is gone. This module owns the state, the input, and the loop; art.js
// paints the lake, ui.js the interface, species.js the fish, audio.js the sound, and
// shots.js stages the screenshot scenes behind ?shot=cast|reel|catch|shop.

import { W, H, WATER_Y, DOCK_EDGE_X, DAY_LEN, CAST_MAX_X, LAND_DIST, clamp, lerp } from './config.js';
import { makeRng } from './rng.js';
import { SPECIES, rollSpecies, rollCatch, fishLength } from './species.js';
import { Sound } from './audio.js';
import {
  drawBackdrop, drawWater, drawShadows, drawRipples, drawDock, drawFisher,
  drawLine, drawFishShape, drawParticles, drawFireflies, vignette,
} from './art.js';
import {
  UPGRADES, hudButtons, shopButtons, dayEndButton, drawHUD, drawHint, drawMessage,
  drawPower, drawTension, drawCatchCard, drawShop, drawDayEnd, drawTitle, drawFloaters,
} from './ui.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed')) || (shotName ? 7 : Math.floor(Math.random() * 1e9));

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const s = {
  mode: 'title', prevMode: 'idle', shotMode: false,
  time: 0, dayT: 0.32, day: 1, coins: 20, catchesToday: 0, soldToday: 0,
  log: [], bestToday: null, upgrades: { rod: 0, bait: 0, line: 0 },
  power: 0, holding: false, muted: false,
  bobber: { active: false, x: 0, y: 0, vx: 0, vy: 0, dip: 0 },
  shadows: [], curious: null, hooked: null, card: null, daySummary: null,
  particles: [], ripples: [], floaters: [], shake: 0,
  waitT: 0, waitTotal: 0, nibbles: [], biteT: 0, reelTickT: 0, rippleT: 0,
  message: null, hint: '',
  rng: makeRng(seed), sound: new Sound(),
};

// A debug handle for automated play-testing; harmless in normal play.
window.__duskwater = s;

function spawnShadows() {
  s.shadows = [];
  for (let i = 0; i < 7; i++) {
    const species = s.rng.weighted(SPECIES.slice(0, 6), (sp) => sp.spawn);
    s.shadows.push({
      species,
      x: s.rng.range(460, 1220),
      y: s.rng.range(496, 648),
      homeY: 0, dir: s.rng.chance(0.5) ? 1 : -1,
      speed: s.rng.range(15, 36),
      len: s.rng.range(species.len[0], species.len[1]),
      phase: s.rng.range(0, 6.28), curious: false,
    });
    s.shadows[i].homeY = s.shadows[i].y;
  }
}
spawnShadows();
if (shotName) applyShot(s, shotName);

function say(text) {
  s.message = { text, t: 2.6 };
  statusEl.textContent = text;
}

function splash(x, y, count, spread = 150) {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (s.rng.next() - 0.5) * 1.8;
    const v = s.rng.range(50, spread);
    s.particles.push({
      kind: 'drop', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      size: s.rng.range(1.5, 3.6), life: s.rng.range(0.3, 0.75), maxLife: 0.75,
    });
  }
  s.ripples.push({ x, y: WATER_Y + 6, r: 12, alpha: 0.9 });
  s.ripples.push({ x, y: WATER_Y + 6, r: 30, alpha: 0.5 });
}

function sparkles(x, y, count) {
  for (let i = 0; i < count; i++) {
    s.particles.push({
      kind: 'sparkle', x: x + s.rng.range(-130, 130), y: y + s.rng.range(-80, 70),
      vx: 0, vy: -16, size: s.rng.range(5, 11),
      life: s.rng.range(0.8, 1.9), maxLife: 1.9, phase: s.rng.range(0, 6),
    });
  }
}

function floater(text, x, y, color) {
  s.floaters.push({ text, x, y, color, size: 22, life: 1.6, maxLife: 1.6 });
}

// ---- the fishing loop -------------------------------------------------------

function startDay() {
  s.dayT = 0.05;
  s.catchesToday = 0;
  s.soldToday = 0;
  s.log = [];
  s.bestToday = null;
  s.bobber.active = false;
  s.hooked = null;
  s.card = null;
  s.mode = 'idle';
  say(`Day ${s.day} — golden hour. Cast away!`);
}

function cast() {
  const rod = s.upgrades.rod;
  s.bobber = {
    active: true, x: 474, y: 292,
    vx: (305 + s.power * 435) * (1 + rod * 0.045),
    vy: -(295 + s.power * 235),
    dip: 0,
  };
  s.mode = 'casting';
  s.sound.cast();
  statusEl.textContent = 'Cast away.';
}

function landBobber() {
  const b = s.bobber;
  b.x = clamp(b.x, 470, CAST_MAX_X);
  b.y = WATER_Y + 2;
  b.vx = 0;
  b.vy = 0;
  splash(b.x, WATER_Y + 2, 22, 130);
  s.sound.splash(0.8);
  s.sound.plip();
  const bait = s.upgrades.bait;
  s.waitTotal = Math.max(1.5, s.rng.range(2.7, 6.4) * (1 - bait * 0.09));
  s.waitT = s.waitTotal;
  s.nibbles = [0.55, 0.28].filter(() => s.rng.chance(0.8));
  let nearest = null;
  let best = Infinity;
  for (const sh of s.shadows) {
    const d = Math.abs(sh.x - b.x);
    if (d < best) { best = d; nearest = sh; }
  }
  s.curious = nearest;
  if (nearest) nearest.curious = true;
  s.mode = 'waiting';
}

function hookFish() {
  const species = rollSpecies(s.rng, s.upgrades.bait, s.day);
  const { kg, value } = rollCatch(s.rng, species, s.day);
  const dist = Math.max(120, s.bobber.x - (DOCK_EDGE_X + 24));
  const line = s.upgrades.line;
  s.hooked = {
    species, kg, value,
    dist, startDist: dist, tension: 0.45,
    greenZone: [0.34 - line * 0.028, 0.72 + line * 0.028],
    bursting: false, burstT: s.rng.range(0.7, 1.4), escapeT: 0,
    x: s.bobber.x, y: WATER_Y + 16, len: fishLength(species, kg), progress: 0,
  };
  s.bobber.active = false;
  s.mode = 'reeling';
  s.sound.hook();
  splash(s.hooked.x, WATER_Y + 2, 30, 180);
  say(`Hooked a ${species.name}!`);
}

function loseFish(reason) {
  const f = s.hooked;
  if (f) splash(f.x, WATER_Y + 2, 26, 170);
  s.hooked = null;
  s.bobber.active = false;
  if (s.curious) s.curious.curious = false;
  s.curious = null;
  s.mode = 'idle';
  if (reason === 'snap') { s.sound.snap(); say('The line snapped!'); }
  else { s.sound.escape(); say('It slipped away…'); }
}

function landFish() {
  const f = s.hooked;
  s.hooked = null;
  s.catchesToday += 1;
  const entry = { name: f.species.name, kg: f.kg, value: f.value, tier: f.species.tier };
  s.log.push(entry);
  if (!s.bestToday || entry.value > s.bestToday.value) s.bestToday = entry;
  s.card = { species: f.species, kg: f.kg, value: f.value, t: 0 };
  s.mode = 'caught';
  splash(DOCK_EDGE_X + 40, WATER_Y + 2, 34, 200);
  if (f.species.tier >= 2) sparkles(W - 240, 240, 18);
  floater(`+${f.value}c in the log`, DOCK_EDGE_X + 90, WATER_Y - 60, '#ffd166');
  s.sound.catchJingle(f.species.tier);
  if (s.curious) s.curious.curious = false;
  s.curious = null;
  statusEl.textContent = `Caught a ${f.species.name}, ${f.kg.toFixed(1)} kilos, worth ${f.value} coins.`;
}

function endDay() {
  const soldFor = s.log.reduce((sum, e) => sum + e.value, 0);
  s.coins += soldFor;
  s.soldToday += soldFor;
  s.daySummary = { day: s.day, catches: s.catchesToday, best: s.bestToday, soldFor: s.soldToday };
  s.log = [];
  s.bobber.active = false;
  s.mode = 'dayend';
  s.sound.coin();
  statusEl.textContent = `Day ${s.day} complete. Sold the catch for ${soldFor} coins.`;
}

// ---- update -----------------------------------------------------------------

function updateShadows(dt) {
  for (const sh of s.shadows) {
    if (sh.curious && (s.mode === 'waiting' || s.mode === 'bite')) {
      const tx = s.bobber.x - 26;
      const ty = WATER_Y + 74;
      const dx = tx - sh.x;
      const dy = ty - sh.y;
      const d = Math.hypot(dx, dy) || 1;
      const speed = clamp(d * 1.4, 12, 95);
      sh.x += (dx / d) * speed * dt;
      sh.y += (dy / d) * speed * dt;
      sh.dir = dx >= 0 ? 1 : -1;
      if (d < 30) sh.x += Math.sin(s.time * 1.8 + sh.phase) * 22 * dt;
    } else {
      sh.x += sh.dir * sh.speed * dt;
      sh.y += (sh.homeY + Math.sin(s.time * 0.6 + sh.phase) * 12 - sh.y) * dt * 0.7;
      if (sh.x > 1252) sh.dir = -1;
      if (sh.x < 424) sh.dir = 1;
    }
  }
}

function updateReel(dt) {
  const f = s.hooked;
  f.burstT -= dt;
  if (f.burstT <= 0) {
    f.bursting = !f.bursting;
    f.burstT = f.bursting
      ? s.rng.range(0.65, 1.25) * (0.7 + f.species.strength * 0.45)
      : s.rng.range(1.0, 2.1);
    if (f.bursting) splash(f.x, WATER_Y + 2, 14, 150);
  }
  const burstPower = f.bursting ? f.species.strength : 0.22 * f.species.strength;
  const [greenLo, greenHi] = f.greenZone;
  const inGreen = f.tension >= greenLo && f.tension <= greenHi;
  if (s.holding) {
    const reelRate = (60 + s.upgrades.rod * 10) * (inGreen ? 1.32 : 0.72);
    f.dist -= reelRate * dt;
    f.tension += dt * (0.33 + 0.6 * burstPower - s.upgrades.line * 0.032);
    s.reelTickT -= dt;
    if (s.reelTickT <= 0) { s.sound.reelTick(); s.reelTickT = 0.09; }
  } else {
    f.tension -= dt * 0.85;
    f.dist += dt * (f.bursting ? 46 * f.species.strength : 5);
  }
  f.tension = clamp(f.tension, 0, 1.05);
  f.dist = Math.min(f.dist, f.startDist);
  if (f.tension < 0.05 && f.bursting) f.escapeT += dt;
  else f.escapeT = Math.max(0, f.escapeT - dt * 1.6);
  f.progress = clamp(1 - f.dist / f.startDist, 0, 1);
  f.x = DOCK_EDGE_X + 24 + f.dist;
  const thrash = f.bursting ? Math.abs(Math.sin(s.time * 9)) * 20 : Math.sin(s.time * 2.6) * 5;
  f.y = WATER_Y + 15 - thrash;
  if (f.bursting && s.rng.chance(dt * 22)) splash(f.x + s.rng.range(-30, 30), WATER_Y + 2, 5, 130);
  s.shake = f.tension > 0.8 ? (f.tension - 0.8) * 16 : 0;
  if (f.tension >= 1) return loseFish('snap');
  if (f.escapeT > 1.3) return loseFish('escape');
  if (f.dist <= LAND_DIST) return landFish();
}

function update(dt) {
  s.time += dt;
  if (s.message) s.message.t -= dt;
  for (const p of s.particles) {
    p.life -= dt;
    if (p.kind === 'drop') { p.vy += 640 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    else { p.y += p.vy * dt; }
  }
  s.particles = s.particles.filter((p) => p.life > 0);
  for (const r of s.ripples) { r.r += 48 * dt; r.alpha -= dt * 0.5; }
  s.ripples = s.ripples.filter((r) => r.alpha > 0);
  for (const f of s.floaters) { f.y -= 36 * dt; f.life -= dt; }
  s.floaters = s.floaters.filter((f) => f.life > 0);
  s.rippleT -= dt;
  if (s.rippleT <= 0) {
    s.rippleT = s.rng.range(0.7, 1.8);
    s.ripples.push({ x: s.rng.range(430, 1240), y: WATER_Y + s.rng.range(10, 90), r: 6, alpha: 0.4 });
  }
  updateShadows(s.shotMode ? dt * 0.12 : dt);

  if (s.shotMode) {
    if (s.mode === 'reeling' && s.rng.chance(dt * 42)) {
      splash(s.hooked.x + s.rng.range(-52, 52), WATER_Y + 2, 9, 200);
    }
    if (s.mode === 'caught' && s.rng.chance(dt * 7)) sparkles(W - 240, 240, 3);
    return;
  }

  const fishing = ['idle', 'charging', 'casting', 'waiting', 'bite', 'reeling'].includes(s.mode);
  if (fishing) s.dayT = Math.min(1, s.dayT + dt / DAY_LEN);

  switch (s.mode) {
    case 'charging':
      s.power = Math.min(1, s.power + dt / 1.15);
      s.hint = 'Release to cast!';
      break;
    case 'casting': {
      const b = s.bobber;
      b.vy += 920 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y >= WATER_Y + 2 && b.vy > 0) landBobber();
      s.hint = '';
      break;
    }
    case 'waiting': {
      const b = s.bobber;
      b.dip = Math.max(0, b.dip - dt * 3.2);
      b.y = WATER_Y + 2 + Math.sin(s.time * 2.1) * 2.4 + b.dip * 9;
      s.waitT -= dt;
      const frac = s.waitT / s.waitTotal;
      if (s.nibbles.length && frac < s.nibbles[0]) {
        s.nibbles.shift();
        b.dip = 0.55;
        s.sound.nibble();
        s.ripples.push({ x: b.x, y: WATER_Y + 6, r: 10, alpha: 0.7 });
      }
      if (s.waitT <= 0) {
        s.mode = 'bite';
        s.biteT = 0.85;
        b.dip = 1;
        splash(b.x, WATER_Y + 2, 16, 140);
        s.sound.bite();
        statusEl.textContent = 'A fish is biting! Press now!';
      }
      s.hint = 'Wait for the bite…  (press to reel in)';
      break;
    }
    case 'bite': {
      const b = s.bobber;
      b.y = WATER_Y + 11 + Math.sin(s.time * 16) * 2;
      s.biteT -= dt;
      s.hint = 'NOW! Press to hook it!';
      if (s.biteT <= 0) {
        s.bobber.active = false;
        if (s.curious) s.curious.curious = false;
        s.curious = null;
        s.mode = 'idle';
        s.sound.escape();
        say('Too slow — it took the bait and left.');
      }
      break;
    }
    case 'reeling':
      updateReel(dt);
      s.hint = s.holding
        ? 'Ease off when it runs — watch the needle'
        : 'Hold to reel · let go when it runs';
      break;
    case 'caught':
      if (s.card) s.card.t += dt;
      s.hint = 'Click to keep fishing';
      if (s.card && s.card.t > 3.0) { s.card = null; s.mode = 'idle'; }
      break;
    case 'idle':
      s.hint = 'Hold to charge your cast';
      break;
    default:
      s.hint = '';
  }

  if (s.dayT >= 1 && ['idle', 'waiting', 'charging'].includes(s.mode)) endDay();
}

// ---- render -----------------------------------------------------------------

function render() {
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  ctx.fillStyle = '#141126';
  ctx.fillRect(-view.ox / view.scale, -view.oy / view.scale, W + (2 * view.ox) / view.scale, H + (2 * view.oy) / view.scale);

  ctx.save();
  if (s.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
  }
  drawBackdrop(ctx, s);
  drawWater(ctx, s);
  drawShadows(ctx, s);
  drawRipples(ctx, s);
  drawDock(ctx, s);
  const rodTip = drawFisher(ctx, s);
  if (s.mode === 'reeling' && s.hooked) {
    const f = s.hooked;
    drawFishShape(ctx, f.x, f.y, f.len, f.bursting ? Math.sin(s.time * 10) * 0.22 : 0.06,
      f.species, { flip: true, wiggle: s.time * 13 });
  }
  drawLine(ctx, s, rodTip);
  drawParticles(ctx, s);
  drawFireflies(ctx, s);
  ctx.restore();

  if (s.mode !== 'title') drawHUD(ctx, s);
  if (s.mode === 'charging') drawPower(ctx, s);
  if (s.mode === 'reeling') drawTension(ctx, s);
  if (s.mode === 'caught') drawCatchCard(ctx, s);
  drawMessage(ctx, s);
  drawFloaters(ctx, s);
  if (s.mode !== 'title' && s.mode !== 'shop' && s.mode !== 'dayend') drawHint(ctx, s);
  if (s.mode === 'title') drawTitle(ctx, s);
  if (s.mode === 'shop') drawShop(ctx, s);
  if (s.mode === 'dayend') drawDayEnd(ctx, s);
  vignette(ctx);
}

// ---- input ------------------------------------------------------------------

const view = { scale: 1, ox: 0, oy: 0 };
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  view.scale = Math.min(canvas.width / W, canvas.height / H);
  view.ox = (canvas.width - W * view.scale) / 2;
  view.oy = (canvas.height - H * view.scale) / 2;
}
addEventListener('resize', resize);
resize();

function stagePos(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
}
const hit = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

function toggleShop() {
  if (s.mode === 'shop') {
    s.mode = s.prevMode;
    s.sound.ui();
  } else if (['idle', 'waiting', 'caught'].includes(s.mode)) {
    s.prevMode = s.mode;
    s.mode = 'shop';
    s.sound.ui();
  }
}

function shopAction(id) {
  if (id === 'close') return toggleShop();
  if (id === 'sell') {
    const total = s.log.reduce((sum, e) => sum + e.value, 0);
    if (total <= 0) return s.sound.deny();
    s.coins += total;
    s.soldToday += total;
    s.log = [];
    s.sound.coin();
    floater(`+${total} coins`, 420, 560, '#ffd166');
    say(`Sold the catch for ${total} coins.`);
    return;
  }
  const up = UPGRADES.find((u) => `buy-${u.id}` === id);
  if (!up) return;
  const level = s.upgrades[up.id];
  if (level >= 5 || s.coins < up.prices[level]) return s.sound.deny();
  s.coins -= up.prices[level];
  s.upgrades[up.id] += 1;
  s.sound.coin();
  say(`${up.name} upgraded to level ${level + 1}!`);
}

function press() {
  s.sound.unlock();
  s.holding = true;
  switch (s.mode) {
    case 'title':
      startDay();
      break;
    case 'idle':
      s.power = 0;
      s.mode = 'charging';
      break;
    case 'bite':
      hookFish();
      break;
    case 'waiting':
      s.bobber.active = false;
      if (s.curious) s.curious.curious = false;
      s.curious = null;
      s.mode = 'idle';
      say('Reeled in.');
      break;
    case 'caught':
      if (s.card && s.card.t > 0.45) { s.card = null; s.mode = 'idle'; }
      break;
    default:
      break;
  }
}

function release() {
  s.holding = false;
  if (s.mode === 'charging') cast();
}

canvas.addEventListener('pointerdown', (event) => {
  const p = stagePos(event);
  s.sound.unlock();
  if (s.mode === 'shop') {
    const btn = shopButtons(s).find((b) => hit(p, b));
    if (btn) shopAction(btn.id);
    return;
  }
  if (s.mode === 'dayend') {
    if (hit(p, dayEndButton())) { s.day += 1; startDay(); }
    return;
  }
  if (s.mode !== 'title') {
    const btn = hudButtons().find((b) => hit(p, b));
    if (btn) {
      if (btn.id === 'shop') toggleShop();
      else { s.muted = s.sound.toggleMute(); }
      return;
    }
  }
  press();
});
addEventListener('pointerup', release);
canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

addEventListener('keydown', (event) => {
  if (event.repeat) return;
  if (event.code === 'Space') { event.preventDefault(); press(); }
  else if (event.code === 'KeyB' || event.code === 'Tab') { event.preventDefault(); s.sound.unlock(); toggleShop(); }
  else if (event.code === 'Escape' && s.mode === 'shop') toggleShop();
  else if (event.code === 'KeyM') { s.sound.unlock(); s.muted = s.sound.toggleMute(); }
});
addEventListener('keyup', (event) => {
  if (event.code === 'Space') release();
});

// ---- loop -------------------------------------------------------------------

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

export { lerp };
