// Duskwater's art: the whole scene is drawn in code, no image files. A gradient sunset sky,
// layered mountain and pine silhouettes, a lake with a sun-glitter path, a wooden dock with a
// lantern, the fisher and their bending rod, fish shadows under the surface, and every species
// painted from its colours and pattern. Decorative layout (stars, trees, glitter) is seeded
// once so the scene is the same every load; only light and motion change with the day.

import { W, H, WATER_Y, DOCK_Y, DOCK_EDGE_X, FISHER_X, TAU, clamp, lerp, mixHex, alphaHex } from './config.js';
import { makeRng } from './rng.js';

const decor = makeRng(20261213);
const STARS = Array.from({ length: 90 }, () => ({
  x: decor.range(0, W), y: decor.range(0, 300), r: decor.range(0.6, 1.7), phase: decor.range(0, TAU),
}));
const CLOUDS = Array.from({ length: 8 }, (_, i) => ({
  x: decor.range(-100, W), y: 46 + i * 34 + decor.range(-12, 12),
  w: decor.range(150, 340), speed: decor.range(1.5, 4), puffs: decor.int(4, 7), seed: decor.range(0, 100),
}));
function ridge(baseY, amp, step) {
  const pts = [];
  let y = baseY - decor.range(0, amp);
  for (let x = -40; x <= W + 40; x += step) {
    pts.push([x, y]);
    y = clamp(y + decor.range(-amp * 0.55, amp * 0.55), baseY - amp, baseY - 6);
  }
  return pts;
}
const RIDGE_FAR = ridge(WATER_Y, 190, 90);
const RIDGE_MID = ridge(WATER_Y, 128, 64);
const PINES = [];
for (let x = -10; x < W + 20; x += decor.range(16, 34)) {
  PINES.push({ x, h: decor.range(34, 86), w: decor.range(15, 26) });
}
const GLITTER = Array.from({ length: 170 }, () => ({
  off: decor.range(-1, 1), depth: Math.pow(decor.next(), 1.6),
  len: decor.range(6, 30), phase: decor.range(0, TAU), speed: decor.range(1.5, 4),
}));
const KELP = Array.from({ length: 26 }, (_, i) => ({
  x: i < 13 ? decor.range(8, 300) : decor.range(980, 1272),
  h: decor.range(46, 120), phase: decor.range(0, TAU),
}));
const FIREFLIES = Array.from({ length: 16 }, () => ({
  x: decor.range(30, 1250), y: decor.range(330, 560), phase: decor.range(0, TAU), speed: decor.range(0.2, 0.6),
}));
const BIRDS = Array.from({ length: 5 }, (_, i) => ({
  off: i * 37, y: 120 + i * 16, speed: 13 + i * 1.6, phase: decor.range(0, TAU),
}));

/** Where the sun sits for a given point in the day (0 = golden hour, 1 = last light). */
export function sunPos(dayT) {
  return { x: lerp(905, 872, dayT), y: lerp(356, 446, dayT) };
}

function skyStops(dayT) {
  return [
    [0, mixHex('#35306e', '#191638', dayT)],
    [0.34, mixHex('#7a447f', '#3d2760', dayT)],
    [0.58, mixHex('#c94f6d', '#7c3558', dayT)],
    [0.8, mixHex('#f28c4b', '#c25a3d', dayT)],
    [1, mixHex('#ffd98a', '#f2a65a', dayT)],
  ];
}

/** Sky, stars, clouds, sun, mountain ridges, pine shoreline, birds. */
export function drawBackdrop(ctx, s) {
  const { dayT, time: t } = s;
  const sky = ctx.createLinearGradient(0, 0, 0, WATER_Y + 4);
  for (const [at, color] of skyStops(dayT)) sky.addColorStop(at, color);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, WATER_Y + 4);

  const starAlpha = clamp((dayT - 0.45) * 1.6, 0, 0.85);
  if (starAlpha > 0.02) {
    for (const star of STARS) {
      const tw = 0.6 + 0.4 * Math.sin(t * 2 + star.phase);
      ctx.fillStyle = `rgba(255,246,220,${(starAlpha * tw).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, TAU);
      ctx.fill();
    }
  }

  const sun = sunPos(dayT);
  const glow = ctx.createRadialGradient(sun.x, sun.y, 10, sun.x, sun.y, 340);
  glow.addColorStop(0, 'rgba(255,214,140,0.85)');
  glow.addColorStop(0.25, 'rgba(255,166,88,0.42)');
  glow.addColorStop(1, 'rgba(255,140,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sun.x - 360, sun.y - 360, 720, 720);
  ctx.fillStyle = mixHex('#fff6d8', '#ffb36b', dayT);
  ctx.beginPath();
  ctx.arc(sun.x, sun.y, 44, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.arc(sun.x, sun.y - 6, 34, 0, TAU);
  ctx.fill();

  for (const cloud of CLOUDS) {
    const cx = ((cloud.x + t * cloud.speed) % (W + 420)) - 210;
    const base = mixHex('#8a4a72', '#4a2c58', dayT);
    const lit = mixHex('#f7a56b', '#c96a4e', dayT);
    const crng = makeRng(Math.floor(cloud.seed * 1000));
    for (let i = 0; i < cloud.puffs; i++) {
      const px = cx + (i / cloud.puffs - 0.5) * cloud.w + crng.range(-14, 14);
      const py = cloud.y + crng.range(-7, 7);
      const pr = cloud.w * crng.range(0.13, 0.22);
      ctx.fillStyle = alphaHex('#000000', 0) || base;
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.7, pr * 0.52, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = lit;
      ctx.beginPath();
      ctx.ellipse(px, py + pr * 0.3, pr * 1.45, pr * 0.34, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  drawRidge(ctx, RIDGE_FAR, mixHex('#6a4a7d', '#3a2a55', dayT));
  drawRidge(ctx, RIDGE_MID, mixHex('#4c3563', '#2a1f45', dayT));

  ctx.fillStyle = mixHex('#33254a', '#1d1533', dayT);
  ctx.fillRect(0, WATER_Y - 16, W, 18);
  for (const pine of PINES) drawPine(ctx, pine.x, WATER_Y - 8, pine.w, pine.h);

  ctx.strokeStyle = 'rgba(38,26,54,0.75)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const bird of BIRDS) {
    const bx = ((t * bird.speed + bird.off * 9) % (W + 160)) - 80;
    const by = bird.y + Math.sin(t * 0.7 + bird.phase) * 7;
    const flap = Math.sin(t * 7 + bird.phase) * 4;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by + flap);
    ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 3, bx + 9, by + flap);
    ctx.stroke();
  }
}

function drawRidge(ctx, pts, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-40, WATER_Y + 4);
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.lineTo(W + 40, WATER_Y + 4);
  ctx.closePath();
  ctx.fill();
  // A warm rim along the crest, where the last light catches it.
  ctx.strokeStyle = 'rgba(255,183,120,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

function drawPine(ctx, x, baseY, w, h) {
  ctx.beginPath();
  ctx.moveTo(x, baseY - h);
  ctx.lineTo(x + w * 0.32, baseY - h * 0.55);
  ctx.lineTo(x + w * 0.16, baseY - h * 0.55);
  ctx.lineTo(x + w * 0.5, baseY - h * 0.18);
  ctx.lineTo(x + w * 0.14, baseY - h * 0.18);
  ctx.lineTo(x + w * 0.14, baseY);
  ctx.lineTo(x - w * 0.14, baseY);
  ctx.lineTo(x - w * 0.14, baseY - h * 0.18);
  ctx.lineTo(x - w * 0.5, baseY - h * 0.18);
  ctx.lineTo(x - w * 0.16, baseY - h * 0.55);
  ctx.lineTo(x - w * 0.32, baseY - h * 0.55);
  ctx.closePath();
  ctx.fill();
}

/** The lake: depth gradient, light rays, kelp, the sun's glitter path, surface shimmer. */
export function drawWater(ctx, s) {
  const { dayT, time: t } = s;
  const grad = ctx.createLinearGradient(0, WATER_Y, 0, H);
  grad.addColorStop(0, mixHex('#d97a52', '#9a4f4a', dayT));
  grad.addColorStop(0.16, mixHex('#8a5570', '#54365c', dayT));
  grad.addColorStop(0.45, mixHex('#3d4a75', '#26304f', dayT));
  grad.addColorStop(1, mixHex('#1c2c4a', '#101a30', dayT));
  ctx.fillStyle = grad;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  const sun = sunPos(dayT);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, WATER_Y, W, H - WATER_Y);
  ctx.clip();
  ctx.globalAlpha = 0.05 + dayT * 0.02;
  ctx.fillStyle = '#ffd98a';
  for (let i = 0; i < 4; i++) {
    const rx = sun.x - 150 + i * 95 + Math.sin(t * 0.3 + i) * 12;
    ctx.beginPath();
    ctx.moveTo(rx, WATER_Y);
    ctx.lineTo(rx + 42, WATER_Y);
    ctx.lineTo(rx - 60, H);
    ctx.lineTo(rx - 130, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = 'rgba(16,32,44,0.55)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const kelp of KELP) {
    const sway = Math.sin(t * 0.8 + kelp.phase) * 9;
    ctx.beginPath();
    ctx.moveTo(kelp.x, H + 4);
    ctx.quadraticCurveTo(kelp.x + sway, H - kelp.h * 0.55, kelp.x + sway * 1.7, H - kelp.h);
    ctx.stroke();
  }

  for (const g of GLITTER) {
    const y = WATER_Y + 4 + g.depth * (H - WATER_Y - 14);
    const spread = 26 + g.depth * 190;
    const x = sun.x + g.off * spread + Math.sin(t * 0.6 + g.phase) * 6;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * g.speed + g.phase));
    const len = g.len * (0.5 + g.depth) * tw;
    ctx.strokeStyle = `rgba(255,${190 + Math.floor(40 * tw)},120,${(0.5 * tw * (1 - g.depth * 0.55)).toFixed(3)})`;
    ctx.lineWidth = 1.6 + g.depth * 1.6;
    ctx.beginPath();
    ctx.moveTo(x - len / 2, y);
    ctx.lineTo(x + len / 2, y);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(255,220,170,0.16)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 26; i++) {
    const y = WATER_Y + 8 + i * 10.5;
    const x = ((i * 173 + t * (6 + i * 0.4)) % (W + 160)) - 80;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 34 + (i % 5) * 9, y);
    ctx.stroke();
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(255,226,178,0.5)';
  ctx.fillRect(0, WATER_Y - 1, W, 2);
}

/** Expanding rings where the bobber landed, a fish rose, or rain would fall. */
export function drawRipples(ctx, s) {
  for (const r of s.ripples) {
    ctx.strokeStyle = `rgba(255,232,200,${(r.alpha * 0.55).toFixed(3)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.26, 0, 0, TAU);
    ctx.stroke();
  }
}

/**
 * One fish, painted from its species. Faces right unless flip; silhouette draws the dark
 * underwater shadow version. wiggle animates the tail.
 */
export function drawFishShape(ctx, x, y, len, angle, species, opts = {}) {
  const { flip = false, alpha = 1, silhouette = false, wiggle = 0 } = opts;
  const hgt = len * 0.34;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (flip) ctx.scale(-1, 1);
  ctx.globalAlpha = alpha;

  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(len * 0.5, 0);
    ctx.bezierCurveTo(len * 0.3, -hgt * 0.62, -len * 0.12, -hgt * 0.58, -len * 0.38, -hgt * 0.16);
    ctx.lineTo(-len * 0.38, hgt * 0.16);
    ctx.bezierCurveTo(-len * 0.12, hgt * 0.58, len * 0.3, hgt * 0.62, len * 0.5, 0);
    ctx.closePath();
  };

  const tailSwing = Math.sin(wiggle) * hgt * 0.34;
  ctx.fillStyle = silhouette ? '#0e1830' : species.colors.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.36, 0);
  ctx.lineTo(-len * 0.62, -hgt * 0.52 + tailSwing);
  ctx.lineTo(-len * 0.54, tailSwing * 0.7);
  ctx.lineTo(-len * 0.62, hgt * 0.52 + tailSwing);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-len * 0.05, -hgt * 0.44);
  ctx.quadraticCurveTo(len * 0.08, -hgt * 0.86, len * 0.24, -hgt * 0.4);
  ctx.quadraticCurveTo(len * 0.08, -hgt * 0.3, -len * 0.05, -hgt * 0.44);
  ctx.fill();

  if (silhouette) {
    ctx.fillStyle = '#0e1830';
    bodyPath();
    ctx.fill();
  } else {
    const grad = ctx.createLinearGradient(0, -hgt * 0.6, 0, hgt * 0.6);
    grad.addColorStop(0, species.colors.body);
    grad.addColorStop(0.72, species.colors.belly);
    grad.addColorStop(1, species.colors.belly);
    ctx.fillStyle = grad;
    bodyPath();
    ctx.fill();
    ctx.save();
    bodyPath();
    ctx.clip();
    drawPattern(ctx, len, hgt, species);
    const sheen = ctx.createLinearGradient(0, -hgt * 0.6, 0, hgt * 0.1);
    sheen.addColorStop(0, 'rgba(255,255,255,0.34)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(-len * 0.62, -hgt * 0.62, len * 1.15, hgt * 0.75);
    ctx.restore();
    ctx.strokeStyle = 'rgba(30,20,40,0.35)';
    ctx.lineWidth = 1.4;
    bodyPath();
    ctx.stroke();
  }

  ctx.fillStyle = silhouette ? '#0e1830' : species.colors.fin;
  ctx.beginPath();
  ctx.moveTo(len * 0.1, hgt * 0.18);
  ctx.quadraticCurveTo(len * 0.02, hgt * 0.62, -len * 0.14, hgt * 0.5);
  ctx.quadraticCurveTo(-len * 0.02, hgt * 0.24, len * 0.1, hgt * 0.18);
  ctx.fill();

  if (!silhouette) {
    ctx.strokeStyle = 'rgba(30,20,40,0.4)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(len * 0.26, 0, hgt * 0.34, -1.1, 1.1);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(len * 0.36, -hgt * 0.14, Math.max(2.4, len * 0.045), 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1c1626';
    ctx.beginPath();
    ctx.arc(len * 0.375, -hgt * 0.14, Math.max(1.3, len * 0.026), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawPattern(ctx, len, hgt, species) {
  const c = species.colors;
  if (species.pattern === 'stripes') {
    ctx.fillStyle = alphaHex(c.accent, 0.55);
    for (let i = 0; i < 5; i++) {
      const x = len * (0.28 - i * 0.15);
      ctx.beginPath();
      ctx.ellipse(x, 0, len * 0.035, hgt * 0.62, 0.18, 0, TAU);
      ctx.fill();
    }
  } else if (species.pattern === 'spots') {
    const rng = makeRng(species.id.length * 977 + len);
    ctx.fillStyle = alphaHex(c.accent, 0.6);
    for (let i = 0; i < 16; i++) {
      ctx.beginPath();
      ctx.arc(rng.range(-len * 0.34, len * 0.34), rng.range(-hgt * 0.42, hgt * 0.3), rng.range(2, 4.6), 0, TAU);
      ctx.fill();
    }
  } else if (species.pattern === 'patches') {
    const rng = makeRng(4242 + Math.floor(len));
    ctx.fillStyle = alphaHex(c.accent, 0.85);
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(rng.range(-len * 0.32, len * 0.36), rng.range(-hgt * 0.4, hgt * 0.34),
        rng.range(len * 0.07, len * 0.14), rng.range(hgt * 0.2, hgt * 0.4), rng.range(0, TAU), 0, TAU);
      ctx.fill();
    }
  } else if (species.pattern === 'glow') {
    const rng = makeRng(777 + Math.floor(len));
    ctx.fillStyle = c.accent;
    ctx.shadowColor = c.accent;
    ctx.shadowBlur = 9;
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.arc(len * (0.34 - i * 0.085), Math.sin(i * 1.4) * hgt * 0.16, 2.6, 0, TAU);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    void rng;
  }
}

/** The fish shadows cruising under the surface — the player's only hint of what's down there. */
export function drawShadows(ctx, s) {
  for (const sh of s.shadows) {
    const bob = Math.sin(s.time * 1.3 + sh.phase) * 4;
    drawFishShape(ctx, sh.x, sh.y + bob, sh.len, sh.dir > 0 ? 0.03 : -0.03, sh.species, {
      flip: sh.dir < 0, alpha: 0.5, silhouette: true, wiggle: s.time * 6 + sh.phase,
    });
    ctx.fillStyle = 'rgba(255,214,150,0.05)';
    ctx.beginPath();
    ctx.ellipse(sh.x, sh.y + bob, sh.len * 0.62, sh.len * 0.24, 0, 0, TAU);
    ctx.fill();
  }
}

/** Dock, posts, lantern, bucket and tackle box, with their water reflections. */
export function drawDock(ctx, s) {
  const t = s.time;
  ctx.fillStyle = 'rgba(10,16,32,0.4)';
  ctx.beginPath();
  ctx.ellipse(DOCK_EDGE_X / 2, WATER_Y + 66, DOCK_EDGE_X * 0.62, 42, 0, 0, TAU);
  ctx.fill();

  for (const px of [36, 150, 262, 356]) {
    ctx.fillStyle = '#3d2a1e';
    ctx.fillRect(px, DOCK_Y - 6, 15, 118);
    ctx.fillStyle = 'rgba(255,180,110,0.14)';
    ctx.fillRect(px + 11, DOCK_Y - 6, 4, 118);
    ctx.strokeStyle = 'rgba(255,232,200,0.2)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(px + 7, WATER_Y + 62, 20 + Math.sin(t * 1.6 + px) * 3, 5, 0, 0, TAU);
    ctx.stroke();
  }

  for (let i = 0; i < 9; i++) {
    const x = i * 44 - 6;
    ctx.fillStyle = i % 2 ? '#6e4c32' : '#7a5538';
    ctx.fillRect(x, DOCK_Y - 14, 42, 14);
    ctx.fillStyle = 'rgba(255,190,120,0.22)';
    ctx.fillRect(x, DOCK_Y - 14, 42, 3);
    ctx.strokeStyle = 'rgba(40,24,14,0.6)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, DOCK_Y - 13.5, 41, 13);
  }
  ctx.fillStyle = '#54382a';
  ctx.fillRect(0, DOCK_Y, DOCK_EDGE_X, 10);

  ctx.fillStyle = '#8a4a3a';
  ctx.beginPath();
  ctx.moveTo(196, DOCK_Y - 14);
  ctx.lineTo(202, DOCK_Y - 44);
  ctx.lineTo(230, DOCK_Y - 44);
  ctx.lineTo(236, DOCK_Y - 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a85a44';
  ctx.fillRect(200, DOCK_Y - 48, 32, 6);
  ctx.fillStyle = '#3f5a52';
  ctx.fillRect(96, DOCK_Y - 38, 52, 24);
  ctx.fillStyle = '#4d6f64';
  ctx.fillRect(96, DOCK_Y - 38, 52, 7);
  ctx.strokeStyle = '#2c4038';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(122, DOCK_Y - 38, 13, Math.PI, TAU);
  ctx.stroke();

  const flicker = 0.9 + 0.1 * Math.sin(t * 11) * Math.sin(t * 5.7);
  ctx.fillStyle = '#2e2018';
  ctx.fillRect(360, DOCK_Y - 118, 7, 106);
  ctx.fillRect(360, DOCK_Y - 118, 30, 6);
  const lx = 384;
  const ly = DOCK_Y - 96;
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 86 * flicker);
  glow.addColorStop(0, 'rgba(255,196,110,0.55)');
  glow.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx - 90, ly - 90, 180, 180);
  ctx.strokeStyle = '#241a12';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lx, DOCK_Y - 112);
  ctx.lineTo(lx, ly - 13);
  ctx.stroke();
  ctx.fillStyle = '#2e2018';
  ctx.fillRect(lx - 10, ly - 13, 20, 5);
  ctx.fillRect(lx - 10, ly + 10, 20, 5);
  ctx.fillStyle = `rgba(255,${205 + Math.floor(20 * flicker)},130,0.95)`;
  ctx.fillRect(lx - 7, ly - 8, 14, 18);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(lx - 2.5, ly - 5, 5, 12);

  for (let i = 0; i < 12; i++) {
    const y = WATER_Y + 10 + i * 13;
    const wob = Math.sin(t * 2.4 + i * 1.3) * (3 + i);
    ctx.strokeStyle = `rgba(255,190,110,${(0.34 - i * 0.024).toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lx - 9 + wob, y);
    ctx.lineTo(lx + 9 + wob, y);
    ctx.stroke();
  }
}

/**
 * The fisher and their rod. Pose follows the game mode: leaning back while charging, braced
 * while reeling. Returns the rod tip, where the line begins.
 */
export function drawFisher(ctx, s) {
  const t = s.time;
  const mode = s.mode;
  const lean = mode === 'charging' ? -0.1 - s.power * 0.12
    : mode === 'reeling' ? 0.1 + s.hooked.tension * 0.08
    : mode === 'casting' ? 0.16
    : Math.sin(t * 0.9) * 0.012;
  const hipX = FISHER_X;
  const hipY = DOCK_Y - 62;
  const shX = hipX + Math.sin(lean) * 62;
  const shY = hipY - Math.cos(lean) * 62;
  const headX = shX + Math.sin(lean) * 24;
  const headY = shY - Math.cos(lean) * 24;
  const gripX = shX + 40;
  const gripY = shY + 30;

  const tipBase = mode === 'charging'
    ? { x: 428 - s.power * 46, y: 252 - s.power * 26 }
    : mode === 'casting'
      ? { x: 512, y: 300 }
      : mode === 'reeling'
        ? { x: 468, y: 306 + s.hooked.tension * 22 }
        : mode === 'waiting' || mode === 'bite'
          ? { x: 474, y: 292 }
          : { x: 462, y: 282 };
  const bend = mode === 'reeling' ? 26 + s.hooked.tension * 58
    : mode === 'charging' ? 10 + s.power * 22
    : 7;

  ctx.strokeStyle = '#241d33';
  ctx.lineCap = 'round';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(hipX - 13, DOCK_Y - 14);
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(hipX + 17, DOCK_Y - 14);
  ctx.stroke();
  ctx.fillStyle = '#1a1428';
  ctx.fillRect(hipX - 24, DOCK_Y - 16, 22, 7);
  ctx.fillRect(hipX + 8, DOCK_Y - 16, 24, 7);

  ctx.strokeStyle = '#2e2a4a';
  ctx.lineWidth = 21;
  ctx.beginPath();
  ctx.moveTo(hipX, hipY + 4);
  ctx.lineTo(shX, shY + 6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,179,107,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hipX + 9, hipY);
  ctx.lineTo(shX + 9, shY + 4);
  ctx.stroke();

  ctx.strokeStyle = '#2e2a4a';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(shX + 2, shY + 10);
  ctx.quadraticCurveTo(shX + 26, shY + 34, gripX, gripY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(shX - 2, shY + 12);
  ctx.quadraticCurveTo(shX + 18, shY + 44, gripX - 16, gripY + 9);
  ctx.stroke();
  ctx.fillStyle = '#c98a5e';
  ctx.beginPath();
  ctx.arc(gripX, gripY, 6, 0, TAU);
  ctx.arc(gripX - 16, gripY + 9, 5.4, 0, TAU);
  ctx.fill();

  ctx.fillStyle = '#c98a5e';
  ctx.beginPath();
  ctx.arc(headX, headY, 14.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(60,36,24,0.88)';
  ctx.beginPath();
  ctx.arc(headX + 5, headY + 7, 8.5, 0.1, Math.PI - 0.55);
  ctx.fill();
  ctx.fillStyle = '#8a5a34';
  ctx.beginPath();
  ctx.ellipse(headX + 2, headY - 9, 25, 6, lean * 0.6, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(headX, headY - 14, 14.5, 10, lean * 0.6, Math.PI, TAU);
  ctx.fill();
  ctx.fillStyle = '#6e4526';
  ctx.fillRect(headX - 14, headY - 16, 28, 4);

  const ctrlX = (gripX + tipBase.x) / 2 + bend * 0.4;
  const ctrlY = (gripY + tipBase.y) / 2 + bend;
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(gripX - 22, gripY + 12);
  ctx.lineTo(gripX + 6, gripY - 3);
  ctx.stroke();
  ctx.strokeStyle = '#6e4a2c';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(gripX, gripY);
  ctx.quadraticCurveTo(ctrlX, ctrlY, tipBase.x, tipBase.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,190,120,0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(gripX, gripY - 2);
  ctx.quadraticCurveTo(ctrlX, ctrlY - 2, tipBase.x, tipBase.y - 1);
  ctx.stroke();
  ctx.fillStyle = '#2c2c3a';
  ctx.beginPath();
  ctx.arc(gripX - 6, gripY + 13, 8, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(gripX - 6, gripY + 13, 5, 0, TAU);
  ctx.stroke();

  return tipBase;
}

/** The line from rod tip to bobber (or to the hooked fish), and the bobber itself. */
export function drawLine(ctx, s, rodTip) {
  const t = s.time;
  if (s.mode === 'reeling' && s.hooked) {
    const f = s.hooked;
    const vib = f.tension > 0.78 ? Math.sin(t * 46) * 2.2 : 0;
    ctx.strokeStyle = 'rgba(240,244,255,0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(rodTip.x, rodTip.y);
    ctx.lineTo(f.x + f.len * 0.42, f.y - 4 + vib);
    ctx.stroke();
    return;
  }
  const b = s.bobber;
  if (!b.active) return;
  const sag = s.mode === 'casting' ? 6 : 26;
  ctx.strokeStyle = 'rgba(240,244,255,0.75)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(rodTip.x, rodTip.y);
  ctx.quadraticCurveTo((rodTip.x + b.x) / 2, (rodTip.y + b.y) / 2 + sag, b.x, b.y - 6);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,220,180,0.25)';
  ctx.beginPath();
  ctx.ellipse(b.x, WATER_Y + 7, 13, 3.4, 0, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(Math.sin(t * 2.2) * 0.16);
  ctx.fillStyle = '#f4f1e8';
  ctx.beginPath();
  ctx.arc(0, 0, 7.5, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#d8402e';
  ctx.beginPath();
  ctx.arc(0, 0, 7.5, Math.PI, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,26,20,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 7.5, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#d8402e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(0, -15);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(0, -16.5, 3, 0, TAU);
  ctx.fill();
  ctx.restore();

  if (s.mode === 'bite') {
    const pop = 1 + Math.sin(t * 18) * 0.12;
    ctx.save();
    ctx.translate(b.x + 4, b.y - 52);
    ctx.scale(pop, pop);
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = 'rgba(60,30,10,0.85)';
    ctx.lineWidth = 4;
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('!', 0, 0);
    ctx.fillText('!', 0, 0);
    ctx.restore();
  }
}

/** Splash droplets and sparkles. */
export function drawParticles(ctx, s) {
  for (const p of s.particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    if (p.kind === 'drop') {
      ctx.fillStyle = `rgba(230,244,255,${(a * 0.9).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    } else if (p.kind === 'sparkle') {
      const r = p.size * (0.6 + 0.4 * Math.sin(s.time * 9 + p.phase));
      ctx.strokeStyle = `rgba(255,224,150,${a.toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x - r, p.y);
      ctx.lineTo(p.x + r, p.y);
      ctx.moveTo(p.x, p.y - r);
      ctx.lineTo(p.x, p.y + r);
      ctx.stroke();
    }
  }
}

/** Evening fireflies drifting over the dock and shore. */
export function drawFireflies(ctx, s) {
  const glow = clamp((s.dayT - 0.3) * 1.8, 0.15, 1);
  for (const f of FIREFLIES) {
    const x = f.x + Math.sin(s.time * f.speed + f.phase) * 36;
    const y = f.y + Math.cos(s.time * f.speed * 1.3 + f.phase) * 16;
    const a = glow * Math.max(0, Math.sin(s.time * 1.7 + f.phase * 3));
    if (a < 0.03) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 13);
    g.addColorStop(0, `rgba(255,236,160,${(a * 0.9).toFixed(3)})`);
    g.addColorStop(1, 'rgba(255,236,160,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 13, y - 13, 26, 26);
  }
}

/** A soft darkening at the corners, so the eye stays on the water. */
export function vignette(ctx) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.52, W / 2, H / 2, H * 0.98);
  g.addColorStop(0, 'rgba(10,8,24,0)');
  g.addColorStop(1, 'rgba(10,8,24,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}
