// The lake's eight species, common to legendary. Each carries everything the game needs to
// draw it (colours, pattern, size), fight it (strength), and price it (coins per kilo). All
// names, colours and patterns are original to Duskwater.

export const RARITY_NAMES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
export const RARITY_COLORS = ['#b8c4ce', '#7fd8a4', '#6db3f2', '#c792ea', '#ffd166'];

export const SPECIES = [
  {
    id: 'glass-minnow', name: 'Glass Minnow', tier: 0,
    kg: [0.1, 0.4], valuePerKg: 16, spawn: 30, strength: 0.35, len: [36, 48],
    colors: { body: '#9fc6d8', belly: '#e8f4f8', fin: '#6fa3ba', accent: '#dff2fa' },
    pattern: 'plain',
  },
  {
    id: 'ember-perch', name: 'Ember Perch', tier: 0,
    kg: [0.3, 0.9], valuePerKg: 22, spawn: 26, strength: 0.5, len: [52, 68],
    colors: { body: '#e07b39', belly: '#f7c873', fin: '#b34a26', accent: '#8c3418' },
    pattern: 'stripes',
  },
  {
    id: 'mossback-carp', name: 'Mossback Carp', tier: 0,
    kg: [0.8, 2.4], valuePerKg: 17, spawn: 20, strength: 0.65, len: [72, 96],
    colors: { body: '#6d7f4a', belly: '#c9c48f', fin: '#4c5c33', accent: '#3e4d2a' },
    pattern: 'spots',
  },
  {
    id: 'violet-trout', name: 'Violet Trout', tier: 1,
    kg: [0.6, 1.8], valuePerKg: 36, spawn: 12, strength: 0.8, len: [64, 86],
    colors: { body: '#7a5fa8', belly: '#d9c8ee', fin: '#563d80', accent: '#e8b4d8' },
    pattern: 'spots',
  },
  {
    id: 'lantern-eel', name: 'Lantern Eel', tier: 1,
    kg: [0.5, 1.6], valuePerKg: 46, spawn: 8, strength: 0.9, len: [88, 116],
    colors: { body: '#1f4d4a', belly: '#3d7a72', fin: '#14332f', accent: '#ffe28a' },
    pattern: 'glow',
  },
  {
    id: 'dusk-koi', name: 'Dusk Koi', tier: 2,
    kg: [1.2, 3.6], valuePerKg: 64, spawn: 5, strength: 1.05, len: [84, 112],
    colors: { body: '#f2e3c9', belly: '#fdf6e9', fin: '#e0a458', accent: '#c94f3d' },
    pattern: 'patches',
  },
  {
    id: 'moonfin-pike', name: 'Moonfin Pike', tier: 2,
    kg: [2.0, 5.0], valuePerKg: 80, spawn: 3.4, strength: 1.25, len: [110, 142],
    colors: { body: '#5d7fa6', belly: '#cfe0ef', fin: '#3d5a7d', accent: '#eaf4ff' },
    pattern: 'stripes',
  },
  {
    id: 'auric-sturgeon', name: 'Auric Sturgeon', tier: 4,
    kg: [4.0, 9.0], valuePerKg: 145, spawn: 1.1, strength: 1.5, len: [140, 180],
    colors: { body: '#c9973f', belly: '#f0d48a', fin: '#9a6f24', accent: '#fff0b8' },
    pattern: 'glow',
  },
];

/**
 * Roll which species takes the bait. Better bait and later days tilt the odds toward the
 * rarer tiers; the common fish never quite leave.
 */
export function rollSpecies(rng, baitLevel, day) {
  const tilt = 1 + baitLevel * 0.38 + (day - 1) * 0.06;
  return rng.weighted(SPECIES, (sp) => sp.spawn * Math.pow(tilt, sp.tier));
}

/**
 * Roll a caught fish's weight and coin value. Weight skews small (a trophy is a surprise),
 * and each new day the market pays a little more.
 */
export function rollCatch(rng, species, day) {
  const t = Math.pow(rng.next(), 1.35);
  const kg = species.kg[0] + t * (species.kg[1] - species.kg[0]);
  const dayBonus = 1 + (day - 1) * 0.08;
  const value = Math.max(2, Math.round(kg * species.valuePerKg * dayBonus));
  return { kg: Math.round(kg * 10) / 10, value };
}

/** Draw length for a fish of this weight, so a heavy catch looks heavy. */
export function fishLength(species, kg) {
  const t = (kg - species.kg[0]) / (species.kg[1] - species.kg[0]);
  return species.len[0] + Math.min(1, Math.max(0, t)) * (species.len[1] - species.len[0]);
}
