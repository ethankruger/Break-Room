import { Rng, deal } from '../../core/rng.js';

export const ROUND = 7;
export const SECONDS = 25;
export const ZONES = [
  [0, 'Sunlit shelf'], [400, 'Kelp line'], [900, 'Twilight zone'], [1600, 'Midnight zone'], [2400, 'The abyss'], [3300, 'The trench'],
];
export const zoneAt = (m) => ZONES.findLast(([d]) => m >= d)[1];

/** One category from each topic, in a seeded order. */
export function pickRound(topics, seed) {
  const picks = topics.map((t) => ({ topic: t.topic, label: t.label, cat: deal(t.categories, 1, seed, `deepcut|${t.topic}`)[0] }));
  return new Rng(`${seed}|order`).shuffle(picks).slice(0, ROUND);
}

/** A few rarer answers to show afterwards: rarer than yours where possible. */
export function rarerAnswers(cat, answer, seed, count = 4) {
  const floor = Math.min(4, (answer?.tier ?? 2) + 1);
  const pool = cat.answers.filter(([n, t]) => t >= floor && n !== answer?.name);
  const rng = new Rng(`${seed}|${cat.id}|rarer`);
  const deepest = rng.shuffle(pool.filter((a) => a[1] === 5)).slice(0, 2);
  const rest = rng.shuffle(pool.filter((a) => !deepest.includes(a) && a[1] < 5)).slice(0, count - deepest.length);
  return [...rest, ...deepest].sort((a, b) => a[1] - b[1]).map(([name, tier]) => ({ name, tier }));
}
