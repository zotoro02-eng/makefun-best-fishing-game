// The screenshot scenes behind ?shot=cast|reel|catch|shop. Each pose puts the real game into
// that state — same render path, same HUD, same panels — with a seeded, believable moment:
// a bobber out with fish shadows gathering, a pike thrashing on the line, a koi on the catch
// card, and the day log & shop with the day's worth added up. Gameplay timers freeze in shot
// mode; water, light and particles keep breathing.

import { WATER_Y, DOCK_EDGE_X } from './config.js';
import { SPECIES } from './species.js';

const byId = (id) => SPECIES.find((sp) => sp.id === id);

function shadow(id, x, y, dir, len) {
  return { species: byId(id), x, y, dir, len, speed: 22, homeY: y, phase: x * 0.013, curious: false };
}

function baseScene(s) {
  s.day = 2;
  s.coins = 145;
  s.upgrades = { rod: 1, bait: 1, line: 1 };
  s.shadows = [
    shadow('mossback-carp', 690, 556, 1, 88),
    shadow('ember-perch', 952, 512, -1, 60),
    shadow('violet-trout', 1086, 592, -1, 76),
    shadow('glass-minnow', 540, 612, 1, 42),
    shadow('lantern-eel', 1168, 536, -1, 104),
  ];
  s.ripples = [];
  s.particles = [];
  s.floaters = [];
  s.message = null;
}

function splashBurst(s, x, y, count, spread = 130) {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (s.rng.next() - 0.5) * 1.7;
    const v = s.rng.range(60, spread);
    s.particles.push({
      kind: 'drop', x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      size: s.rng.range(1.6, 3.6), life: s.rng.range(0.35, 0.8), maxLife: 0.8,
    });
  }
}

function sparkleBurst(s, x, y, count) {
  for (let i = 0; i < count; i++) {
    s.particles.push({
      kind: 'sparkle',
      x: x + s.rng.range(-120, 120), y: y + s.rng.range(-70, 60),
      vx: 0, vy: -14, size: s.rng.range(5, 11),
      life: s.rng.range(0.8, 1.8), maxLife: 1.8, phase: s.rng.range(0, 6),
    });
  }
}

/** Stage the named screenshot scene on state `s`. Unknown names fall back to cast. */
export function applyShot(s, name) {
  s.shotMode = true;
  baseScene(s);

  if (name === 'reel') {
    s.mode = 'reeling';
    s.dayT = 0.5;
    s.catchesToday = 4;
    s.bobber.active = false;
    const species = byId('moonfin-pike');
    const fishX = 618;
    s.hooked = {
      species, kg: 3.4, value: 272,
      dist: fishX - (DOCK_EDGE_X + 24), startDist: 452,
      tension: 0.6, greenZone: [0.312, 0.748],
      bursting: true, burstT: 0.8, escapeT: 0,
      x: fishX, y: WATER_Y + 14, len: 132, progress: 0.52,
    };
    s.shadows[0].x = 846;
    splashBurst(s, fishX - 30, WATER_Y + 4, 42, 190);
    splashBurst(s, fishX + 44, WATER_Y + 4, 26, 150);
    s.ripples.push(
      { x: fishX, y: WATER_Y + 8, r: 44, alpha: 0.8 },
      { x: fishX, y: WATER_Y + 8, r: 78, alpha: 0.45 },
    );
    s.hint = 'Hold to reel · let go when it runs';
    return;
  }

  if (name === 'catch') {
    s.mode = 'caught';
    s.dayT = 0.56;
    s.catchesToday = 5;
    s.bobber.active = false;
    s.card = { species: byId('dusk-koi'), kg: 2.6, value: 172, t: 1 };
    sparkleBurst(s, 1010, 240, 16);
    s.ripples.push({ x: 520, y: WATER_Y + 8, r: 36, alpha: 0.6 });
    s.hint = 'Click to keep fishing';
    return;
  }

  if (name === 'shop') {
    s.mode = 'shop';
    s.prevMode = 'idle';
    s.dayT = 0.62;
    s.catchesToday = 5;
    s.upgrades = { rod: 2, bait: 1, line: 1 };
    s.bobber.active = false;
    s.log = [
      { name: 'Ember Perch', kg: 0.7, value: 15, tier: 0 },
      { name: 'Mossback Carp', kg: 1.9, value: 32, tier: 0 },
      { name: 'Glass Minnow', kg: 0.3, value: 5, tier: 0 },
      { name: 'Violet Trout', kg: 1.3, value: 47, tier: 1 },
      { name: 'Dusk Koi', kg: 1.9, value: 122, tier: 2 },
    ];
    s.hint = '';
    return;
  }

  // cast (the cover): bobber out, line over the water, shadows gathering below.
  s.mode = 'waiting';
  s.dayT = 0.34;
  s.catchesToday = 4;
  s.bobber = { active: true, x: 838, y: WATER_Y + 2, vx: 0, vy: 0, dip: 0 };
  const curious = shadow('violet-trout', 768, 522, 1, 78);
  curious.curious = true;
  s.shadows.unshift(curious);
  s.curious = curious;
  s.ripples.push(
    { x: 838, y: WATER_Y + 6, r: 26, alpha: 0.85 },
    { x: 838, y: WATER_Y + 6, r: 52, alpha: 0.5 },
    { x: 838, y: WATER_Y + 6, r: 84, alpha: 0.28 },
  );
  s.hint = 'Wait for the bite…';
}
