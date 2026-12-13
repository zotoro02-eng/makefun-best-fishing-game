// Duskwater's interface: the HUD, title screen, cast power arc, reel tension bar, the catch
// card, the day log & shop panel, and the end-of-day summary. Panels are warm dark glass over
// the sunset, so the scene stays the star. Button rectangles are exported so main.js can
// hit-test clicks against exactly what is drawn.

import { W, H, TAU, clamp, lerp, easeOut } from './config.js';
import { RARITY_NAMES, RARITY_COLORS, fishLength } from './species.js';
import { drawFishShape } from './art.js';

export const UPGRADES = [
  {
    id: 'rod', name: 'Rod', icon: '🎣',
    desc: 'Longer casts, faster reeling',
    prices: [40, 80, 140, 220, 340],
  },
  {
    id: 'bait', name: 'Bait', icon: '🪱',
    desc: 'Quicker bites, rarer fish',
    prices: [35, 70, 120, 190, 300],
  },
  {
    id: 'line', name: 'Line', icon: '🧵',
    desc: 'Wider safe tension, harder to snap',
    prices: [30, 60, 105, 170, 260],
  },
];

const PANEL = 'rgba(26,21,46,0.93)';
const PANEL_EDGE = 'rgba(255,190,120,0.38)';
const INK = '#f7ecd8';
const MUTED = '#cdbfa6';
const ACCENT = '#ffd166';
const GREEN = '#7fd8a4';
const RED = '#ff7a6b';
const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, r = 18) {
  ctx.save();
  ctx.shadowColor = 'rgba(8,6,20,0.55)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, r);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function text(ctx, str, x, y, { font = `600 17px ${SANS}`, color = INK, align = 'left', baseline = 'middle' } = {}) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(str, x, y);
}

export function drawButton(ctx, rect, label, { enabled = true, primary = false, fontSize = 16 } = {}) {
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 11);
  ctx.fillStyle = !enabled ? 'rgba(90,82,110,0.5)'
    : primary ? 'rgba(255,170,80,0.92)' : 'rgba(255,220,170,0.14)';
  ctx.fill();
  ctx.strokeStyle = enabled ? 'rgba(255,205,150,0.55)' : 'rgba(200,190,210,0.25)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, {
    font: `700 ${fontSize}px ${SANS}`,
    color: !enabled ? 'rgba(230,222,235,0.45)' : primary ? '#3a2410' : INK,
    align: 'center',
  });
}

export function hudButtons() {
  return [
    { id: 'shop', x: W - 248, y: 16, w: 152, h: 40 },
    { id: 'mute', x: W - 86, y: 16, w: 70, h: 40 },
  ];
}

function coinIcon(ctx, x, y, r = 10) {
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#c98f2e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r - 2.6, 0, TAU);
  ctx.stroke();
  text(ctx, 'c', x, y + 1, { font: `800 ${r + 2}px ${SERIF}`, color: '#8a5f14', align: 'center' });
}

/** Coins, catches, day and sun progress, plus the shop and sound buttons. */
export function drawHUD(ctx, s) {
  const pillY = 16;
  const pillH = 40;
  const drawPill = (x, w) => {
    rr(ctx, x, pillY, w, pillH, 20);
    ctx.fillStyle = 'rgba(24,19,44,0.66)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,205,150,0.3)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  };
  drawPill(16, 158);
  coinIcon(ctx, 42, pillY + 20);
  text(ctx, `${s.coins}`, 62, pillY + 21, { font: `800 20px ${SANS}` });
  text(ctx, 'coins', 62 + ctx.measureText(`${s.coins}`).width + 8, pillY + 22, {
    font: `600 13px ${SANS}`, color: MUTED,
  });

  drawPill(186, 168);
  text(ctx, '🐟', 212, pillY + 21, { font: '19px sans-serif', align: 'center' });
  text(ctx, `${s.catchesToday} caught`, 234, pillY + 21, { font: `700 17px ${SANS}` });

  drawPill(366, 206);
  text(ctx, `Day ${s.day}`, 388, pillY + 21, { font: `800 17px ${SANS}` });
  const arcX = 492;
  const arcY = pillY + 27;
  ctx.strokeStyle = 'rgba(255,220,170,0.35)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(arcX, arcY, 34, Math.PI, TAU);
  ctx.stroke();
  const sunA = Math.PI + s.dayT * Math.PI;
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(arcX + Math.cos(sunA) * 34, arcY + Math.sin(sunA) * 34, 5.5, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,170,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(arcX - 40, arcY);
  ctx.lineTo(arcX + 40, arcY);
  ctx.stroke();

  for (const b of hudButtons()) {
    drawButton(ctx, b, b.id === 'shop' ? '🧺 Log & Shop' : s.muted ? '🔇' : '🔊', { fontSize: 15 });
  }
}

/** The contextual one-liner at the bottom: what to do next. */
export function drawHint(ctx, s) {
  if (!s.hint) return;
  ctx.font = `600 16px ${SANS}`;
  const w = ctx.measureText(s.hint).width + 44;
  const x = (W - w) / 2;
  const y = H - 54;
  rr(ctx, x, y, w, 38, 19);
  ctx.fillStyle = 'rgba(24,19,44,0.62)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,150,0.26)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  text(ctx, s.hint, W / 2, y + 20, { align: 'center', color: '#f2e4c8' });
}

/** A short toast under the HUD ("It slipped away…", "Line snapped!"). */
export function drawMessage(ctx, s) {
  if (!s.message || s.message.t <= 0) return;
  const a = clamp(s.message.t / 0.5, 0, 1);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = `700 21px ${SERIF}`;
  const w = ctx.measureText(s.message.text).width + 52;
  rr(ctx, (W - w) / 2, 74, w, 46, 23);
  ctx.fillStyle = 'rgba(26,21,46,0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,150,0.4)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  text(ctx, s.message.text, W / 2, 98, { font: `700 21px ${SERIF}`, align: 'center' });
  ctx.restore();
}

/** The cast power arc beside the fisher while charging. */
export function drawPower(ctx, s) {
  const cx = 404;
  const cy = 392;
  const r = 62;
  const start = Math.PI * 0.85;
  const sweep = Math.PI * 1.15;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(24,19,44,0.55)';
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.arc(cx, cy, r, start, start + sweep);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(127,216,164,0.5)';
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.arc(cx, cy, r, start + sweep * 0.52, start + sweep * 0.86);
  ctx.stroke();
  const grad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  grad.addColorStop(0, '#7fd8a4');
  grad.addColorStop(0.6, '#ffd166');
  grad.addColorStop(1, '#ff7a6b');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, r, start, start + sweep * Math.max(0.012, s.power));
  ctx.stroke();
  text(ctx, 'POWER', cx, cy + 34, { font: `800 13px ${SANS}`, color: MUTED, align: 'center' });
}

/** Reel progress and the tension bar with its safe green zone. */
export function drawTension(ctx, s) {
  const f = s.hooked;
  const w = 560;
  const x = (W - w) / 2;
  const y = H - 132;
  panel(ctx, x - 22, y - 46, w + 44, 118, 16);
  text(ctx, `🎣 ${f.species.name} — ${f.kg.toFixed(1)} kg`, x, y - 22, { font: `800 18px ${SANS}` });
  text(ctx, f.bursting ? 'It is running!' : 'Reel it in', x + w, y - 22, {
    font: `700 15px ${SANS}`, color: f.bursting ? RED : MUTED, align: 'right',
  });

  rr(ctx, x, y - 6, w, 13, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.fill();
  rr(ctx, x, y - 6, w * clamp(f.progress, 0, 1), 13, 7);
  ctx.fillStyle = '#6db3f2';
  ctx.fill();
  text(ctx, '🐟', x + w * clamp(f.progress, 0, 1), y + 1, { font: '17px sans-serif', align: 'center' });

  const barY = y + 20;
  const [greenLo, greenHi] = f.greenZone;
  rr(ctx, x, barY, w, 22, 11);
  ctx.fillStyle = 'rgba(109,179,242,0.4)';
  ctx.fill();
  ctx.fillStyle = 'rgba(127,216,164,0.85)';
  ctx.fillRect(x + w * greenLo, barY, w * (greenHi - greenLo), 22);
  ctx.fillStyle = 'rgba(255,122,107,0.85)';
  ctx.fillRect(x + w * greenHi, barY, w * (1 - greenHi), 22);
  rr(ctx, x, barY, w, 22, 11);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  const nx = x + w * clamp(f.tension, 0, 1);
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = 'rgba(30,20,40,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(nx, barY - 7);
  ctx.lineTo(nx - 8, barY - 19);
  ctx.lineTo(nx + 8, barY - 19);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(nx - 2, barY - 4, 4, 30);
  text(ctx, 'slack', x + 4, barY + 38, { font: `600 12px ${SANS}`, color: MUTED });
  text(ctx, 'TENSION — keep the needle in the green', W / 2, barY + 38, {
    font: `700 12px ${SANS}`, color: MUTED, align: 'center',
  });
  text(ctx, 'snap!', x + w - 4, barY + 38, { font: `700 12px ${SANS}`, color: RED, align: 'right' });
}

/** The card that celebrates a catch: species portrait, weight, value, rarity. */
export function drawCatchCard(ctx, s) {
  const card = s.card;
  if (!card) return;
  const slide = easeOut(card.t / 0.45);
  const w = 412;
  const h = 268;
  const x = W - w - 36 + (1 - slide) * 90;
  const y = 118 + (1 - slide) * 26;
  ctx.save();
  ctx.globalAlpha = slide;
  panel(ctx, x, y, w, h, 20);
  const tierColor = RARITY_COLORS[card.species.tier];
  rr(ctx, x + 16, y + 10, w - 32, 7, 3.5);
  ctx.fillStyle = tierColor;
  ctx.fill();

  const water = ctx.createLinearGradient(0, y + 22, 0, y + 138);
  water.addColorStop(0, 'rgba(217,122,82,0.5)');
  water.addColorStop(1, 'rgba(38,48,79,0.65)');
  rr(ctx, x + 18, y + 22, w - 36, 116, 14);
  ctx.fillStyle = water;
  ctx.fill();
  const len = Math.min(250, fishLength(card.species, card.kg) * 1.9);
  drawFishShape(ctx, x + w / 2, y + 82 + Math.sin(s.time * 2.4) * 3, len,
    Math.sin(s.time * 1.8) * 0.05, card.species, { wiggle: s.time * 7 });

  text(ctx, card.species.name, x + 26, y + 168, { font: `800 30px ${SERIF}` });
  const tag = RARITY_NAMES[card.species.tier].toUpperCase();
  ctx.font = `800 12px ${SANS}`;
  const tagW = ctx.measureText(tag).width + 22;
  rr(ctx, x + w - tagW - 24, y + 154, tagW, 26, 13);
  ctx.fillStyle = tierColor;
  ctx.fill();
  text(ctx, tag, x + w - tagW / 2 - 24, y + 168, {
    font: `800 12px ${SANS}`, color: '#241a30', align: 'center',
  });

  text(ctx, `⚖ ${card.kg.toFixed(1)} kg`, x + 26, y + 206, { font: `700 19px ${SANS}` });
  coinIcon(ctx, x + 168, y + 205, 10);
  text(ctx, `${card.value} coins`, x + 186, y + 206, { font: `800 19px ${SANS}`, color: ACCENT });
  text(ctx, `Added to today's log · ${s.catchesToday} caught today`, x + 26, y + 238, {
    font: `600 14.5px ${SANS}`, color: MUTED,
  });
  ctx.restore();
}

export const SHOP_BOX = { x: 180, y: 76, w: 920, h: 568 };

export function shopButtons(s) {
  const b = SHOP_BOX;
  const buttons = [
    { id: 'close', x: b.x + b.w - 58, y: b.y + 18, w: 40, h: 40 },
    { id: 'sell', x: b.x + 36, y: b.y + b.h - 76, w: 404, h: 48 },
  ];
  UPGRADES.forEach((up, i) => {
    buttons.push({
      id: `buy-${up.id}`,
      x: b.x + b.w - 176, y: b.y + 128 + i * 138, w: 140, h: 46,
    });
  });
  void s;
  return buttons;
}

/** The day log and shop: what today was worth, and better gear to buy with it. */
export function drawShop(ctx, s) {
  ctx.fillStyle = 'rgba(12,9,26,0.55)';
  ctx.fillRect(0, 0, W, H);
  const b = SHOP_BOX;
  panel(ctx, b.x, b.y, b.w, b.h, 22);
  text(ctx, `🧺 Day ${s.day} — Log & Shop`, b.x + 36, b.y + 40, { font: `800 30px ${SERIF}` });
  coinIcon(ctx, b.x + b.w - 196, b.y + 39, 11);
  text(ctx, `${s.coins}`, b.x + b.w - 176, b.y + 40, { font: `800 22px ${SANS}` });
  drawButton(ctx, shopButtons(s)[0], '✕', { fontSize: 17 });

  const logX = b.x + 36;
  const logW = 404;
  text(ctx, "Today's catch", logX, b.y + 92, { font: `800 18px ${SANS}`, color: ACCENT });
  const rows = s.log.slice(-8);
  if (rows.length === 0) {
    text(ctx, 'Nothing yet — the lake is waiting.', logX, b.y + 140, {
      font: `italic 600 16px ${SERIF}`, color: MUTED,
    });
  }
  rows.forEach((entry, i) => {
    const y = b.y + 126 + i * 40;
    if (i % 2 === 0) {
      rr(ctx, logX - 10, y - 17, logW + 20, 36, 9);
      ctx.fillStyle = 'rgba(255,220,170,0.07)';
      ctx.fill();
    }
    ctx.fillStyle = RARITY_COLORS[entry.tier];
    ctx.beginPath();
    ctx.arc(logX + 6, y, 5, 0, TAU);
    ctx.fill();
    text(ctx, entry.name, logX + 22, y + 1, { font: `700 16.5px ${SANS}` });
    text(ctx, `${entry.kg.toFixed(1)} kg`, logX + 252, y + 1, {
      font: `600 15px ${SANS}`, color: MUTED, align: 'right',
    });
    coinIcon(ctx, logX + 300, y, 8);
    text(ctx, `${entry.value}`, logX + logW, y + 1, {
      font: `800 16.5px ${SANS}`, color: ACCENT, align: 'right',
    });
  });
  if (s.log.length > 8) {
    text(ctx, `…and ${s.log.length - 8} more in the bucket`, logX, b.y + 126 + 8 * 40, {
      font: `600 14px ${SANS}`, color: MUTED,
    });
  }
  const total = s.log.reduce((sum, e) => sum + e.value, 0);
  const totalY = b.y + b.h - 118;
  // The flavour tip sits under the log rows, and only while the log leaves it
  // room above the day-total row — a full bucket crowds it out entirely.
  const tipY = Math.max(b.y + 196, b.y + 126 + rows.length * 40 + 28);
  if (tipY + 24 <= totalY - 40) {
    text(ctx, 'Tip: the rarest fish bite at last light,', logX, tipY, {
      font: `italic 600 15px ${SERIF}`, color: MUTED,
    });
    text(ctx, 'when the lantern is lit and the lake goes quiet.', logX, tipY + 24, {
      font: `italic 600 15px ${SERIF}`, color: MUTED,
    });
  }
  ctx.strokeStyle = 'rgba(255,205,150,0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(logX, totalY - 24);
  ctx.lineTo(logX + logW, totalY - 24);
  ctx.stroke();
  text(ctx, `The day so far: ${s.catchesToday} fish`, logX, totalY, { font: `700 17px ${SANS}` });
  coinIcon(ctx, logX + 292, totalY - 1, 9);
  text(ctx, `${total}`, logX + logW, totalY, {
    font: `800 21px ${SANS}`, color: ACCENT, align: 'right',
  });
  drawButton(ctx, shopButtons(s)[1],
    total > 0 ? `Sell all for ${total} coins` : 'Sell all',
    { enabled: total > 0, primary: total > 0, fontSize: 17 });

  const upX = b.x + 492;
  text(ctx, 'Better gear', upX, b.y + 92, { font: `800 18px ${SANS}`, color: ACCENT });
  UPGRADES.forEach((up, i) => {
    const y = b.y + 112 + i * 138;
    const level = s.upgrades[up.id];
    rr(ctx, upX, y, b.w - 492 - 36, 122, 16);
    ctx.fillStyle = 'rgba(255,220,170,0.06)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,205,150,0.2)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    text(ctx, `${up.icon} ${up.name}`, upX + 22, y + 32, { font: `800 21px ${SANS}` });
    for (let p = 0; p < 5; p++) {
      ctx.fillStyle = p < level ? ACCENT : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(upX + 30 + p * 22, y + 64, 7, 0, TAU);
      ctx.fill();
    }
    text(ctx, level >= 5 ? 'Best there is' : `Level ${level} of 5`, upX + 150, y + 65, {
      font: `600 14px ${SANS}`, color: MUTED,
    });
    text(ctx, up.desc, upX + 22, y + 96, { font: `600 15px ${SANS}`, color: MUTED });
    const btn = shopButtons(s)[2 + i];
    if (level >= 5) drawButton(ctx, btn, 'MAX', { enabled: false });
    else {
      const price = up.prices[level];
      drawButton(ctx, btn, `Buy · ${price}c`, { enabled: s.coins >= price, primary: s.coins >= price });
    }
  });
  text(ctx, 'B or Esc to close · the sun waits for no one', W / 2, b.y + b.h - 15, {
    font: `600 13.5px ${SANS}`, color: MUTED, align: 'center',
  });
}

export function dayEndButton() {
  return { id: 'next-day', x: W / 2 - 150, y: 512, w: 300, h: 54 };
}

/** The end-of-day summary: what the day was worth, then tomorrow. */
export function drawDayEnd(ctx, s) {
  ctx.fillStyle = 'rgba(10,8,24,0.5)';
  ctx.fillRect(0, 0, W, H);
  const sum = s.daySummary;
  const w = 600;
  const h = 440;
  const x = (W - w) / 2;
  const y = 118;
  panel(ctx, x, y, w, h, 22);
  text(ctx, `🌇 Day ${sum.day} complete`, W / 2, y + 52, {
    font: `800 36px ${SERIF}`, align: 'center',
  });
  const rows = [
    ['Fish caught', `${sum.catches}`],
    ['Best fish', sum.best ? `${sum.best.name} · ${sum.best.kg.toFixed(1)} kg` : '—'],
    ['Sold at market', `${sum.soldFor} coins`],
    ['Coins in pocket', `${s.coins}`],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 126 + i * 52;
    if (i % 2 === 0) {
      rr(ctx, x + 36, ry - 22, w - 72, 46, 10);
      ctx.fillStyle = 'rgba(255,220,170,0.07)';
      ctx.fill();
    }
    text(ctx, label, x + 56, ry, { font: `600 17px ${SANS}`, color: MUTED });
    text(ctx, value, x + w - 56, ry, { font: `800 19px ${SANS}`, align: 'right' });
  });
  text(ctx, 'Tomorrow the market pays a little more,', W / 2, y + 348, {
    font: `italic 600 16.5px ${SERIF}`, color: MUTED, align: 'center',
  });
  text(ctx, 'and the big ones come closer to the dock.', W / 2, y + 374, {
    font: `italic 600 16.5px ${SERIF}`, color: MUTED, align: 'center',
  });
  drawButton(ctx, dayEndButton(), `Start day ${sum.day + 1} →`, { primary: true, fontSize: 19 });
}

/** The title screen over the living scene. */
export function drawTitle(ctx, s) {
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(16,12,36,0.42)');
  shade.addColorStop(0.45, 'rgba(16,12,36,0.08)');
  shade.addColorStop(1, 'rgba(16,12,36,0.45)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.shadowColor = 'rgba(255,150,70,0.65)';
  ctx.shadowBlur = 34;
  text(ctx, 'DUSKWATER', W / 2, 168, {
    font: `800 96px ${SERIF}`, color: '#fff3da', align: 'center',
  });
  ctx.restore();
  text(ctx, 'a golden-hour fishing day', W / 2, 228, {
    font: `italic 600 27px ${SERIF}`, color: '#ffd9a8', align: 'center',
  });

  const lines = [
    ['Hold & release', 'to cast — the green arc is the sweet spot'],
    ['Press on the !', 'to hook the fish before it slips away'],
    ['Hold to reel', 'keep the tension needle in the green'],
    ['Sell & upgrade', 'better rod, bait and line in the shop (B)'],
  ];
  const boxW = 620;
  const boxX = (W - boxW) / 2;
  panel(ctx, boxX, 272, boxW, 196, 18);
  lines.forEach(([key, desc], i) => {
    const y = 306 + i * 44;
    text(ctx, key, boxX + 232, y, { font: `800 17.5px ${SANS}`, color: ACCENT, align: 'right' });
    text(ctx, desc, boxX + 252, y, { font: `600 16.5px ${SANS}` });
  });

  const pulse = 0.72 + 0.28 * Math.sin(s.time * 3.2);
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, 'Click or press Space to cast off', W / 2, 532, {
    font: `800 26px ${SERIF}`, color: '#fff3da', align: 'center',
  });
  ctx.restore();
  text(ctx, 'Mouse or Space to fish · B for log & shop · M for sound', W / 2, 574, {
    font: `600 15px ${SANS}`, color: 'rgba(247,236,216,0.85)', align: 'center',
  });
}

/** Rising "+N coins" and friends. */
export function drawFloaters(ctx, s) {
  for (const f of s.floaters) {
    const a = clamp(f.life / f.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.shadowColor = 'rgba(10,8,24,0.8)';
    ctx.shadowBlur = 6;
    text(ctx, f.text, f.x, f.y, {
      font: `800 ${f.size || 21}px ${SANS}`, color: f.color || ACCENT, align: 'center',
    });
    ctx.restore();
  }
}

export { lerp };
