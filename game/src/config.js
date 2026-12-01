// NOVA DRIFT — shared constants: arena, colours, waves, scoring.
// SPDX-License-Identifier: MIT

export const ARENA_W = 1280;
export const ARENA_H = 720;
export const PLAYER_SPEED = 360;
export const PLAYER_RADIUS = 18;
export const ORB_RADIUS = 14;
export const MAX_LIVES = 3;
export const TOTAL_WAVES = 10;
export const COMBO_WINDOW = 4.0;
export const COMBO_MAX = 8;
export const DASH_COOLDOWN = 3.0;
export const DASH_TIME = 0.4;
export const DASH_SPEED = 900;
export const FLIP_COOLDOWN = 0.5;
export const NEAR_MISS_DIST = 28;
export const GREED_DIST = 60;
export const FLIP_SHOCK_RADIUS = 170;

export const COLOURS = {
  cyan: '#22d3ee',
  magenta: '#f0f',
  gold: '#fbbf24',
  indigo: '#0b1026',
  white: '#f8fafc',
};

// 0 = cyan, 1 = magenta. Names shown on the wave banner.
export const WAVE_NAMES = [
  'FIRST LIGHT',
  'THE DRIFT BEGINS',
  'RUSTKING AWAKENS',
  'THE SWARM THICKENS',
  'SNIPER ALLEY',
  'MAGNETAR PRIME',
  'THE SPLIT TIDE',
  'STORM OF SHARDS',
  'THE LONG NIGHT',
  'THE VOID ANCHOR',
];

export const BOSS_WAVES = { 3: 'RUSTKING', 6: 'MAGNETAR PRIME', 10: 'THE VOID ANCHOR' };
export const BOSS_HP = { 3: 20, 6: 30, 10: 40 };

// Per-wave spawn plan: how many shards, how fast, which enemy behaviours join.
export const WAVE_PLAN = [
  { shards: 14, interval: 1.06, speed: 74, types: ['drifter'] },
  { shards: 18, interval: 0.97, speed: 84, types: ['drifter', 'chaser'] },
  { shards: 12, interval: 1.01, speed: 90, types: ['drifter', 'chaser'] },
  { shards: 24, interval: 0.85, speed: 100, types: ['drifter', 'chaser', 'spinner'] },
  { shards: 26, interval: 0.81, speed: 108, types: ['drifter', 'chaser', 'spinner', 'splitter', 'sniper'] },
  { shards: 16, interval: 0.92, speed: 112, types: ['drifter', 'chaser', 'spinner'] },
  { shards: 30, interval: 0.74, speed: 120, types: ['drifter', 'chaser', 'spinner', 'splitter'] },
  { shards: 32, interval: 0.70, speed: 128, types: ['drifter', 'chaser', 'spinner', 'splitter', 'sniper'] },
  { shards: 34, interval: 0.66, speed: 136, types: ['drifter', 'chaser', 'spinner', 'splitter', 'sniper'] },
  { shards: 20, interval: 0.87, speed: 140, types: ['drifter', 'chaser', 'spinner', 'splitter', 'sniper'] },
];

export const SCORE = {
  catchBase: 10,
  nearMiss: 25,
  waveClearPerWave: 100,
  perfectWave: 500,
  bossPerBoss: 1000,
  victory: 2000,
};

export const POWERUP_DEFS = {
  shield: { label: 'SHIELD', seconds: 8, colour: '#38bdf8' },
  magnet: { label: 'MAGNET', seconds: 8, colour: '#fbbf24' },
  slow: { label: 'SLOW', seconds: 6, colour: '#a78bfa' },
  bomb: { label: 'BOMB', seconds: 0, colour: '#fb7185' },
  combo2: { label: 'COMBO x2', seconds: 10, colour: '#34d399' },
  life: { label: 'EXTRA LIFE', seconds: 0, colour: '#f472b6' },
};

export function colourName(polarity) {
  return polarity === 0 ? 'cyan' : 'magenta';
}

export function colourHex(polarity) {
  return polarity === 0 ? COLOURS.cyan : COLOURS.magenta;
}
