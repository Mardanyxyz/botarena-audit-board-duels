// Developer page: bot interface contract plus JSON export/import of a full duel log.
export const BOT_INTERFACE_CONTRACT = [
  'function myBot(state) {',
  '  // state: { order, size, ceiling, cost, capacityLeft,',
  '  //          ordersLeft, score, seat, seed, playing }',
  '  // return a whole-number bid, or null to pass.',
  '  // Valid only if cost < bid <= ceiling and capacityLeft >= size.',
  '  if (state.capacityLeft < state.size) return null;',
  '  return state.cost + 2;',
  '}',
].join('\n');
export function exportDuelLogAsJson(log) {
  return JSON.stringify({ format: 'botarena-duel-log/v1', seed: log.seed, hash: log.hash,
    botOne: log.botOne, botTwo: log.botTwo, tiePriority: log.tiePriority,
    totalOne: log.totalOne, totalTwo: log.totalTwo, winner: log.winner,
    orders: log.orders, playings: log.playings }, null, 2);
}
export function importDuelLogFromJson(text) {
  const data = JSON.parse(text);
  if (data.format !== 'botarena-duel-log/v1') throw new Error('not a botarena-duel-log/v1 file');
  if (!Array.isArray(data.orders) || data.orders.length !== 30) throw new Error('log must hold 30 orders');
  if (!Array.isArray(data.playings) || data.playings.length !== 2) throw new Error('log must hold 2 playings');
  return data;
}
export function registerCustomBotFromFunction(name, bidFunction) {
  if (typeof bidFunction !== 'function') throw new Error('a bot is a function state -> bid | null');
  return { name: String(name || 'Custom'), tagline: 'developer bot', bid: bidFunction };
}
