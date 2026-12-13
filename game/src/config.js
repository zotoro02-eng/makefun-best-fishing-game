// Duskwater's shared constants: the stage, the dock, the day, and small math helpers every
// module leans on. The game renders to a fixed 1280x720 stage and scales to the window, so
// layout math never depends on the display.

export const W = 1280;
export const H = 720;

/** The waterline: sky and shore above, the lake below. */
export const WATER_Y = 438;

/** The dock deck the fisher stands on, and where its edge meets the open water. */
export const DOCK_Y = 486;
export const DOCK_EDGE_X = 378;
export const FISHER_X = 306;

/** Seconds of fishing in one day, from golden hour to last light. */
export const DAY_LEN = 170;

/** How far the bobber can land, and where a hooked fish counts as caught. */
export const CAST_MIN_X = 560;
export const CAST_MAX_X = 1224;
export const LAND_DIST = 46;

export const TAU = Math.PI * 2;

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/** Smoothstep easing, for cards and panels sliding into place. */
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeInOut = (t) => {
  t = clamp(t, 0, 1);
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
};

/** Parse a #rrggbb colour into [r, g, b]. */
export function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Blend two #rrggbb colours; t = 0 gives a, t = 1 gives b. */
export function mixHex(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  const r = Math.round(lerp(ca[0], cb[0], t));
  const g = Math.round(lerp(ca[1], cb[1], t));
  const bl = Math.round(lerp(ca[2], cb[2], t));
  return `rgb(${r},${g},${bl})`;
}

/** A colour with alpha, from a #rrggbb and an opacity. */
export function alphaHex(hex, alpha) {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}
