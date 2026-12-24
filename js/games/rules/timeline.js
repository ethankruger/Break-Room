import { deal, Rng } from '../../core/rng.js';
export const SECONDS = 110;
export const CARDS = 11;
export const MISTAKES = 3;

/** An anchor and the cards to place. No two share a year, and years are spread out. */
export function buildRound(events, seed) {
  const pool = deal(events, CARDS * 5, seed, 'timeline');
  const round = [];
  const clash = (a, b) => {
    const gap = Math.abs(a[1] - b[1]);
    return gap < (Math.min(a[1], b[1]) < 1000 ? 25 : Math.min(a[1], b[1]) < 1700 ? 8 : 3);
  };
  for (const e of pool) {
    if (round.length > CARDS) break;
    if (!round.some((x) => clash(x, e))) round.push(e);
  }
  // Start from an event near the middle so both ends are open.
  const mid = round.slice().sort((a, b) => a[1] - b[1])[Math.floor(round.length / 2)];
  const cards = new Rng(`${seed}|order`).shuffle(round.filter((x) => x !== mid));
  return { anchor: mid, cards };
}
/** Index where an event belongs in a list sorted by year. */
export function slotFor(line, event) {
  const i = line.findIndex((x) => x[1] > event[1]);
  return i < 0 ? line.length : i;
}
/** 100 for a correct slot plus up to 50 for placing it within 8 seconds. */
export const cardPoints = (seconds) => 100 + Math.round(50 * Math.max(0, 1 - Math.max(0, seconds) / 8));
export const yearText = (y) => (y < 0 ? `${-y} BC` : y < 1000 ? `AD ${y}` : String(y));
