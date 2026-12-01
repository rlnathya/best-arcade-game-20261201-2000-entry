// NOVA DRIFT — the 20 feats: definitions, unlock checks, toast lines.
// SPDX-License-Identifier: MIT

export const FEATS = [
  { id: 'first-flip', name: 'FIRST FLIP', desc: 'Flip your polarity once' },
  { id: 'first-dash', name: 'FIRST DASH', desc: 'Dash through danger once' },
  { id: 'combo-4', name: 'COMBO x4', desc: 'Reach a 4-catch combo' },
  { id: 'combo-8', name: 'COMBO x8', desc: 'Reach an 8-catch combo' },
  { id: 'near-10', name: 'NEAR MISS x10', desc: 'Graze 10 rust orbs' },
  { id: 'perfect-wave', name: 'PERFECT WAVE', desc: 'Clear a wave without dying' },
  { id: 'boss-1', name: 'RUSTKING DOWN', desc: 'Beat the wave 3 boss' },
  { id: 'boss-2', name: 'MAGNETAR DOWN', desc: 'Beat the wave 6 boss' },
  { id: 'boss-3', name: 'VOID ANCHOR DOWN', desc: 'Beat the final boss' },
  { id: 'score-10k', name: '10K CLUB', desc: 'Score 10,000 in one run' },
  { id: 'score-25k', name: '25K CLUB', desc: 'Score 25,000 in one run' },
  { id: 'score-50k', name: '50K CLUB', desc: 'Score 50,000 in one run' },
  { id: 'score-100k', name: '100K CLUB', desc: 'Score 100,000 in one run' },
  { id: 'magnet-master', name: 'MAGNET MASTER', desc: 'Catch 10 shards with MAGNET active' },
  { id: 'no-flip-wave', name: 'STEADY HAND', desc: 'Clear a wave without flipping' },
  { id: 'greed-5', name: 'GREEDY', desc: 'Score 5 GREED ZONE catches' },
  { id: 'survivor-5', name: 'WAVE 5 SURVIVOR', desc: 'Reach wave 5' },
  { id: 'survivor-10', name: 'WAVE 10 SURVIVOR', desc: 'Reach wave 10' },
  { id: 'powerup-5', name: 'POWER HUNGRY', desc: 'Grab 5 power-ups in one run' },
  { id: 'victory', name: 'REEF SAVED', desc: 'Beat all 10 waves' },
];

export function createFeatState() {
  return { unlocked: [], toasts: [] };
}

// Check every feat against the live game. Returns newly unlocked feat objects.
export function checkFeats(game) {
  const f = game.feats;
  const s = game.score;
  const p = game.player;
  const st = game.stats;
  const newly = [];
  const unlock = (id) => {
    if (f.unlocked.includes(id)) return;
    f.unlocked.push(id);
    const def = FEATS.find(d => d.id === id);
    if (def) { newly.push(def); f.toasts.push(`FEAT UNLOCKED: ${def.name}`); }
  };
  if (p.flips >= 1) unlock('first-flip');
  if (p.dashes >= 1) unlock('first-dash');
  if (s.bestCombo >= 4) unlock('combo-4');
  if (s.bestCombo >= 8) unlock('combo-8');
  if (s.nearMisses >= 10) unlock('near-10');
  if (s.perfectWaves >= 1) unlock('perfect-wave');
  if (s.bossesBeaten >= 1) unlock('boss-1');
  if (s.bossesBeaten >= 2) unlock('boss-2');
  if (s.bossesBeaten >= 3) unlock('boss-3');
  if (s.score >= 10000) unlock('score-10k');
  if (s.score >= 25000) unlock('score-25k');
  if (s.score >= 50000) unlock('score-50k');
  if (s.score >= 100000) unlock('score-100k');
  if (st.magnetCatches >= 10) unlock('magnet-master');
  if (st.noFlipWaveClears >= 1) unlock('no-flip-wave');
  if (s.greedCatches >= 5) unlock('greed-5');
  if (game.wave >= 5) unlock('survivor-5');
  if (game.wave >= 10) unlock('survivor-10');
  if (st.powerups >= 5) unlock('powerup-5');
  if (game.phase === 'victory') unlock('victory');
  return newly;
}
