// Round-robin leaderboard and same-seed version comparison, both from the real engine.
import { playFullDuelTwoPlayingsSeatsSwapped } from './duel-engine-sealed-bid-rules.js';
import { BUILT_IN_BOTS, TAKTIK_X, TAKTIK_Y } from './bots-sprint-marge-taktik-zufall.js';
export const LEADERBOARD_SEEDS = [11, 42, 77];
export function roundRobinLeaderboardWinsDrawsLossesPointsAverage() {
  const table = new Map(BUILT_IN_BOTS.map(b => [b.name,
    { name: b.name, tagline: b.tagline, w: 0, d: 0, l: 0, pts: 0, scoreSum: 0, duels: 0 }]));
  const duels = [];
  for (let i = 0; i < BUILT_IN_BOTS.length; i++) {
    for (let j = i + 1; j < BUILT_IN_BOTS.length; j++) {
      for (const seed of LEADERBOARD_SEEDS) {
        const log = playFullDuelTwoPlayingsSeatsSwapped(BUILT_IN_BOTS[i], BUILT_IN_BOTS[j], seed);
        duels.push(log);
        const a = table.get(log.botOne), b = table.get(log.botTwo);
        a.duels++; b.duels++; a.scoreSum += log.totalOne; b.scoreSum += log.totalTwo;
        if (log.winner === 'Draw') { a.d++; b.d++; a.pts++; b.pts++; }
        else if (log.winner === log.botOne) { a.w++; b.l++; a.pts += 3; }
        else { b.w++; a.l++; b.pts += 3; }
      }
    }
  }
  const rows = [...table.values()].map(r => ({ ...r, avg: r.scoreSum / r.duels }))
    .sort((x, y) => y.pts - x.pts || y.avg - x.avg);
  return { rows, duels, seeds: LEADERBOARD_SEEDS };
}
export const COMPARE_SEEDS = [7, 42, 99];
export function compareTaktikXvsYSameOpponentsSameSeeds() {
  const opponents = BUILT_IN_BOTS.filter(b => b.name !== 'Taktik');
  const matches = [];
  const changed = [];
  let totalX = 0, totalY = 0;
  for (const opp of opponents) {
    for (const seed of COMPARE_SEEDS) {
      const logX = playFullDuelTwoPlayingsSeatsSwapped(TAKTIK_X, opp, seed);
      const logY = playFullDuelTwoPlayingsSeatsSwapped(TAKTIK_Y, opp, seed);
      totalX += logX.totalOne; totalY += logY.totalOne;
      matches.push({ opponent: opp.name, seed, scoreX: logX.totalOne, scoreY: logY.totalOne,
        oppX: logX.totalTwo, oppY: logY.totalTwo, diff: logY.totalOne - logX.totalOne });
      for (let p = 0; p < 2; p++) {
        for (let o = 0; o < 30; o++) {
          const rx = logX.playings[p].rows[o], ry = logY.playings[p].rows[o];
          const wonX = rx.winner === 'Taktik-X', wonY = ry.winner === 'Taktik-Y';
          const profitX = wonX ? rx.profit : 0, profitY = wonY ? ry.profit : 0;
          if (wonX !== wonY || profitX !== profitY) {
            changed.push({ opponent: opp.name, seed, playing: p + 1, order: o + 1,
              size: rx.size, ceiling: rx.ceiling,
              bidX: p === 0 ? rx.bidA : rx.bidB, bidY: p === 0 ? ry.bidA : ry.bidB,
              resultX: wonX ? 'won +' + profitX : 'lost', resultY: wonY ? 'won +' + profitY : 'lost',
              swing: profitY - profitX });
          }
        }
      }
    }
  }
  changed.sort((a, b) => Math.abs(b.swing) - Math.abs(a.swing));
  return { matches, changed, totalX, totalY, diff: totalY - totalX, seeds: COMPARE_SEEDS };
}
