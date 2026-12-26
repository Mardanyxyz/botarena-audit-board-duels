// Engine tests: run with `node tests/engine.test.mjs`. No dependencies.
import assert from 'node:assert';
import { generateThirtyOrdersFromSeed, validateBidAboveCostBelowCeilingWithCapacity,
  lowestValidBidWinsSeatAWinsTies, playFullDuelTwoPlayingsSeatsSwapped, duelLogHash }
  from '../game/duel-engine-sealed-bid-rules.js';
import { BUILT_IN_BOTS, botByName } from '../game/bots-sprint-marge-taktik-zufall.js';
import { roundRobinLeaderboardWinsDrawsLossesPointsAverage, compareTaktikXvsYSameOpponentsSameSeeds }
  from '../game/leaderboard-and-version-compare.js';
import { exportDuelLogAsJson, importDuelLogFromJson }
  from '../game/developer-bot-interface-export-import.js';

let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log('ok -', name); };

check('exactly 30 orders, size 1-5, ceiling 8-28, cost 3 per unit', () => {
  for (const seed of [1, 42, 106, 9999]) {
    const orders = generateThirtyOrdersFromSeed(seed);
    assert.equal(orders.length, 30);
    for (const o of orders) {
      assert.ok(o.size >= 1 && o.size <= 5);
      assert.ok(o.ceiling >= 8 && o.ceiling <= 28);
      assert.equal(o.cost, 3 * o.size);
    }
  }
});
check('bid valid only above cost, at most ceiling, with capacity', () => {
  const order = { size: 2, ceiling: 20, cost: 6 };
  assert.equal(validateBidAboveCostBelowCeilingWithCapacity(6, order, 24).valid, false);
  assert.equal(validateBidAboveCostBelowCeilingWithCapacity(7, order, 24).valid, true);
  assert.equal(validateBidAboveCostBelowCeilingWithCapacity(20, order, 24).valid, true);
  assert.equal(validateBidAboveCostBelowCeilingWithCapacity(21, order, 24).valid, false);
  assert.equal(validateBidAboveCostBelowCeilingWithCapacity(10, order, 1).valid, false);
  assert.equal(validateBidAboveCostBelowCeilingWithCapacity(null, order, 24).valid, false);
  assert.equal(validateBidAboveCostBelowCeilingWithCapacity(10.5, order, 24).valid, false);
});
check('lowest valid bid wins, Seat A wins ties, none valid goes to nobody', () => {
  assert.equal(lowestValidBidWinsSeatAWinsTies({ bid: 9, valid: true }, { bid: 12, valid: true }), 'A');
  assert.equal(lowestValidBidWinsSeatAWinsTies({ bid: 12, valid: true }, { bid: 9, valid: true }), 'B');
  assert.equal(lowestValidBidWinsSeatAWinsTies({ bid: 10, valid: true }, { bid: 10, valid: true }), 'A');
  assert.equal(lowestValidBidWinsSeatAWinsTies({ bid: null, valid: false }, { bid: 9, valid: true }), 'B');
  assert.equal(lowestValidBidWinsSeatAWinsTies({ bid: null, valid: false }, { bid: 3, valid: false }), null);
});
check('same seed and bots always produce the identical log and hash', () => {
  const a = playFullDuelTwoPlayingsSeatsSwapped(botByName('Marge'), botByName('Zufall-fix'), 106);
  const b = playFullDuelTwoPlayingsSeatsSwapped(botByName('Marge'), botByName('Zufall-fix'), 106);
  assert.deepEqual(a, b);
  assert.equal(a.hash, duelLogHash(a));
  assert.match(a.hash, /^[0-9a-f]{8}$/);
});
check('two playings, seats swapped, 24 capacity each, profit is bid minus cost', () => {
  const log = playFullDuelTwoPlayingsSeatsSwapped(botByName('Taktik'), botByName('Sprint'), 42);
  assert.equal(log.playings.length, 2);
  assert.equal(log.playings[0].rows[0].seatA, 'Taktik');
  assert.equal(log.playings[1].rows[0].seatA, 'Sprint');
  for (const playing of log.playings) {
    assert.equal(playing.rows.length, 30);
    for (const r of playing.rows) {
      assert.ok(r.capA >= 0 && r.capB >= 0 && r.capA <= 24 && r.capB <= 24);
      if (r.winnerSeat) assert.equal(r.profit, (r.winnerSeat === 'A' ? r.bidA : r.bidB) - r.cost);
      else assert.equal(r.profit, 0);
    }
  }
  assert.equal(log.totalOne, log.playings[0].scoreA + log.playings[1].scoreB);
  assert.equal(log.totalTwo, log.playings[0].scoreB + log.playings[1].scoreA);
});
check('four built-in bots, all deterministic', () => {
  assert.deepEqual(BUILT_IN_BOTS.map(b => b.name), ['Sprint', 'Marge', 'Taktik', 'Zufall-fix']);
  const state = { order: 5, size: 2, ceiling: 20, cost: 6, capacityLeft: 10,
    ordersLeft: 25, score: 0, seat: 'A', seed: '42', playing: 1 };
  for (const bot of BUILT_IN_BOTS) assert.equal(bot.bid(state), bot.bid(state));
});
check('leaderboard: every pair, W/D/L, 3/1/0 points, average score', () => {
  const board = roundRobinLeaderboardWinsDrawsLossesPointsAverage();
  assert.equal(board.rows.length, 4);
  assert.equal(board.duels.length, 18);
  for (const r of board.rows) {
    assert.equal(r.w + r.d + r.l, 9);
    assert.equal(r.pts, 3 * r.w + r.d);
    assert.ok(r.avg > 0);
  }
});
check('version comparison: same opponents and seeds, changed orders listed', () => {
  const c = compareTaktikXvsYSameOpponentsSameSeeds();
  assert.equal(c.matches.length, 9);
  assert.ok(c.changed.length > 0);
  assert.equal(c.diff, c.totalY - c.totalX);
  for (const r of c.changed) assert.ok(r.resultX !== r.resultY || r.swing !== 0);
});
check('duel log JSON export/import round-trips and rejects foreign JSON', () => {
  const log = playFullDuelTwoPlayingsSeatsSwapped(botByName('Marge'), botByName('Taktik'), 7);
  const back = importDuelLogFromJson(exportDuelLogAsJson(log));
  assert.equal(back.seed, log.seed);
  assert.equal(back.hash, log.hash);
  assert.equal(back.orders.length, 30);
  assert.throws(() => importDuelLogFromJson('{"format":"other"}'));
});
console.log(passed + '/9 engine tests passed');
