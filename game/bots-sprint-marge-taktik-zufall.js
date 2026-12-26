// Four deterministic built-in bots plus two Taktik versions for comparison.
// A bot is bid(visibleState) -> whole-number bid, or null to pass.
import { seededRandomFromSeed } from './duel-engine-sealed-bid-rules.js';
export function sprintBotBidsLowForVolume(s) {
  if (s.capacityLeft < s.size || s.cost + 1 > s.ceiling) return null;
  return s.cost + 1;
}
export function margeBotBidsForMargin(s) {
  if (s.capacityLeft < s.size || s.cost + 1 > s.ceiling) return null;
  const span = s.ceiling - s.cost;
  return Math.min(s.ceiling, s.cost + Math.max(2, Math.round(span * 0.65)));
}
export function taktikBotAdaptsToCapacityAndOrdersLeft(s) {
  if (s.capacityLeft < s.size || s.cost + 1 > s.ceiling) return null;
  const span = s.ceiling - s.cost;
  if (span < 2) return null;
  const scarcity = s.capacityLeft / Math.max(1, s.ordersLeft + 1);
  const lateGame = s.ordersLeft <= 5;
  const share = lateGame ? 0.18 : scarcity < 0.55 ? 0.55 : scarcity < 0.9 ? 0.38 : 0.25;
  return Math.min(s.ceiling, s.cost + Math.max(1, Math.round(span * share)));
}
export function taktikVersionXOldFixedMargin(s) {
  if (s.capacityLeft < s.size || s.cost + 1 > s.ceiling) return null;
  return Math.min(s.ceiling, s.cost + 4);
}
export function taktikVersionYNewAdaptiveMargin(s) {
  return taktikBotAdaptsToCapacityAndOrdersLeft(s);
}
export function zufallFixBotSeededPseudoRandom(s) {
  if (s.capacityLeft < s.size || s.cost + 1 > s.ceiling) return null;
  const rnd = seededRandomFromSeed('zufall:' + s.seed + ':' + s.playing + ':' + s.order + ':' + s.seat);
  if (rnd() < 0.12) return null;
  return s.cost + 1 + Math.floor(rnd() * (s.ceiling - s.cost));
}
export const BUILT_IN_BOTS = [
  { name: 'Sprint', tagline: 'bids low, wins volume', bid: sprintBotBidsLowForVolume },
  { name: 'Marge', tagline: 'bids for margin', bid: margeBotBidsForMargin },
  { name: 'Taktik', tagline: 'adapts to capacity + orders left', bid: taktikBotAdaptsToCapacityAndOrdersLeft },
  { name: 'Zufall-fix', tagline: 'seeded pseudo-random', bid: zufallFixBotSeededPseudoRandom },
];
export const TAKTIK_X = { name: 'Taktik-X', tagline: 'old: fixed cost+4', bid: taktikVersionXOldFixedMargin };
export const TAKTIK_Y = { name: 'Taktik-Y', tagline: 'new: adaptive margin', bid: taktikVersionYNewAdaptiveMargin };
export function botByName(name) {
  return BUILT_IN_BOTS.find(b => b.name === name) || BUILT_IN_BOTS[0];
}
