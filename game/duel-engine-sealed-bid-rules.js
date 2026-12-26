// BotArena duel engine: 30 sealed-bid orders, cost 3/unit, lowest valid bid wins,
// fixed seat-A tie priority, 24 capacity each, two playings with seats swapped.
export function validateBidAboveCostBelowCeilingWithCapacity(bid, order, capacityLeft) {
  if (bid === null || bid === undefined) return { valid: false, reason: 'pass' };
  if (!Number.isInteger(bid)) return { valid: false, reason: 'not a whole number' };
  if (capacityLeft < order.size) return { valid: false, reason: 'not enough capacity' };
  if (bid <= order.cost) return { valid: false, reason: 'bid not above cost ' + order.cost };
  if (bid > order.ceiling) return { valid: false, reason: 'bid above ceiling ' + order.ceiling };
  return { valid: true, reason: 'valid: cost ' + order.cost + ' < bid ' + bid + ' ≤ ceil ' + order.ceiling };
}
export function lowestValidBidWinsSeatAWinsTies(a, b) {
  if (a.valid && b.valid) return a.bid <= b.bid ? 'A' : 'B';
  if (a.valid) return 'A';
  if (b.valid) return 'B';
  return null; // no valid bid: the order goes to nobody
}
export function hashSeedTextToUint32(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function seededRandomFromSeed(seedText) {
  let state = hashSeedTextToUint32(seedText) || 1;
  return function nextRandom() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function generateThirtyOrdersFromSeed(seed) {
  const rnd = seededRandomFromSeed('orders:' + seed);
  const orders = [];
  for (let i = 0; i < 30; i++) {
    const size = 1 + Math.floor(rnd() * 5);
    const ceiling = 8 + Math.floor(rnd() * 21);
    orders.push({ index: i + 1, size, ceiling, cost: 3 * size });
  }
  return orders;
}
export function visibleStateForBot(order, capacityLeft, ordersLeft, score, seat, seed, playing) {
  return { order: order.index, size: order.size, ceiling: order.ceiling, cost: order.cost,
    capacityLeft, ordersLeft, score, seat, seed, playing };
}
export function playOnePlayingSeatAFirst(orders, botSeatA, botSeatB, seed, playing) {
  const cap = { A: 24, B: 24 };
  const score = { A: 0, B: 0 };
  const rows = [];
  for (const order of orders) {
    const ordersLeft = 30 - order.index;
    const bidA = botSeatA.bid(visibleStateForBot(order, cap.A, ordersLeft, score.A, 'A', seed, playing));
    const bidB = botSeatB.bid(visibleStateForBot(order, cap.B, ordersLeft, score.B, 'B', seed, playing));
    const checkA = validateBidAboveCostBelowCeilingWithCapacity(bidA, order, cap.A);
    const checkB = validateBidAboveCostBelowCeilingWithCapacity(bidB, order, cap.B);
    const winnerSeat = lowestValidBidWinsSeatAWinsTies(
      { bid: bidA, valid: checkA.valid }, { bid: bidB, valid: checkB.valid });
    let profit = 0;
    if (winnerSeat) {
      const winBid = winnerSeat === 'A' ? bidA : bidB;
      profit = winBid - order.cost;
      cap[winnerSeat] -= order.size;
      score[winnerSeat] += profit;
    }
    rows.push({ playing, order: order.index, size: order.size, ceiling: order.ceiling, cost: order.cost,
      seatA: botSeatA.name, seatB: botSeatB.name, bidA, bidB,
      validA: checkA.valid, validB: checkB.valid, reasonA: checkA.reason, reasonB: checkB.reason,
      winnerSeat, winner: winnerSeat === 'A' ? botSeatA.name : winnerSeat === 'B' ? botSeatB.name : null,
      profit, capA: cap.A, capB: cap.B, scoreA: score.A, scoreB: score.B,
      tie: checkA.valid && checkB.valid && bidA === bidB });
  }
  return { rows, scoreA: score.A, scoreB: score.B, capA: cap.A, capB: cap.B };
}
export function playFullDuelTwoPlayingsSeatsSwapped(botOne, botTwo, seed) {
  const orders = generateThirtyOrdersFromSeed(seed);
  const first = playOnePlayingSeatAFirst(orders, botOne, botTwo, seed, 1);
  const second = playOnePlayingSeatAFirst(orders, botTwo, botOne, seed, 2);
  const totalOne = first.scoreA + second.scoreB;
  const totalTwo = first.scoreB + second.scoreA;
  const log = { app: 'BotArena', seed: String(seed), botOne: botOne.name, botTwo: botTwo.name,
    tiePriority: 'Seat A wins ties (fixed)', capacityPerPlaying: 24, orders,
    playings: [first, second], totalOne, totalTwo,
    winner: totalOne > totalTwo ? botOne.name : totalTwo > totalOne ? botTwo.name : 'Draw' };
  log.hash = duelLogHash(log);
  return log;
}
export function duelLogHash(log) {
  const text = JSON.stringify([log.seed, log.botOne, log.botTwo,
    log.playings.map(p => p.rows.map(r => [r.order, r.bidA, r.bidB, r.winnerSeat, r.profit]))]);
  return hashSeedTextToUint32(text).toString(16).padStart(8, '0');
}
export function explainWhyOrderWasWonOrLost(row) {
  if (!row.winnerSeat) return 'No valid bid, so order #' + row.order + ' goes to nobody. ' +
    row.seatA + ': ' + row.reasonA + '. ' + row.seatB + ': ' + row.reasonB + '.';
  const winBid = row.winnerSeat === 'A' ? row.bidA : row.bidB;
  const loseBid = row.winnerSeat === 'A' ? row.bidB : row.bidA;
  const loseValid = row.winnerSeat === 'A' ? row.validB : row.validA;
  if (row.tie) return 'Tie at ' + winBid + ': fixed seat priority gives it to Seat A (' + row.winner +
    '). Profit ' + winBid + ' - cost ' + row.cost + ' = +' + row.profit + '.';
  if (!loseValid) return row.winner + ' bid ' + winBid + ', the only valid bid (' +
    (loseBid === null ? 'opponent passed' : 'opponent bid ' + loseBid + ' was invalid') +
    '). Profit ' + winBid + ' - cost ' + row.cost + ' = +' + row.profit + '.';
  return row.winner + ' bid ' + winBid + ' beats ' + loseBid + ': lowest valid bid wins. Profit ' +
    winBid + ' - cost ' + row.cost + ' = +' + row.profit + ', capacity -' + row.size + '.';
}
