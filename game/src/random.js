// NOVA DRIFT — seeded RNG (mulberry32) so spawns are deterministic per seed.
// SPDX-License-Identifier: MIT

export function createRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngRange(rng, min, max) {
  return min + rng() * (max - min);
}

export function rngPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function rngInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}
