import { Rng } from '../../core/rng.js';
export const SECONDS = 90;
export const LEG = 5; // questions before the topic changes
export const MAX = 60;

/** Pairs too close to call fairly are never dealt. */
export const clearGap = (a, b, plain) => (plain ? Math.abs(a - b) >= 2 : Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b)) >= 0.03);

/**
 * The whole run for a seed: [{ deck, a, b }] where a and b are [name, value].
 * Within a leg each b becomes the next a. Later questions sit closer together.
 */
export function buildRun(decks, seed) {
  const rng = new Rng(`${seed}|higherlower`);
  const sorted = decks.map((d) => ({ ...d, items: d.items.slice().sort((x, y) => x[1] - y[1]) }));
  const used = new Map(sorted.map((d) => [d.id, new Set()]));
  const run = [];
  let order = [];
  while (run.length < MAX) {
    if (!order.length) order = rng.shuffle(sorted);
    const deck = order.pop();
    const seen = used.get(deck.id);
    if (deck.items.length - seen.size < LEG + 6) seen.clear();
    let a = rng.pick(deck.items.filter((x) => !seen.has(x[0])));
    seen.add(a[0]);
    for (let i = 0; i < LEG && run.length < MAX; i++) {
      const hard = Math.min(1, run.length / 20);
      const here = deck.items.indexOf(a);
      const open = deck.items.filter((x) => !seen.has(x[0]) && clearGap(x[1], a[1], deck.plain));
      const n = deck.items.length;
      const want = n * (0.42 - 0.34 * hard);
      const near = open.map((x) => [Math.abs(Math.abs(deck.items.indexOf(x) - here) - want), x]).sort((p, q) => p[0] - q[0]).slice(0, 8).map((p) => p[1]);
      const b = rng.pick(near);
      seen.add(b[0]);
      run.push({ deck, a, b });
      a = b;
    }
  }
  return run;
}
export const isRight = (step, pick) => (step.b[1] > step.a[1] ? 'higher' : 'lower') === pick;
