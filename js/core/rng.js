// Seeded randomness. Every daily and challenge round comes from here, so the
// output for a given seed must never change between releases.

export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return h >>> 0;
}

export class Rng {
  /** @param {string|number} seed string seed, or a raw state from `.state` */
  constructor(seed) {
    this.state = typeof seed === 'number' ? seed >>> 0 : hashSeed(String(seed));
  }
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(n) { return Math.floor(this.next() * n); }
  range(a, b) { return a + this.next() * (b - a); }
  pick(list) { return list[this.int(list.length)]; }
  shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
}

/** Short random seed for practice rounds. Safe in a URL. */
export function randomSeed() {
  const a = new Uint32Array(2);
  globalThis.crypto.getRandomValues(a);
  return 'p' + a[0].toString(36) + (a[1] % 46656).toString(36);
}

/**
 * Deal `count` items for a seed. Daily seeds walk through shuffled full cycles
 * of the pool, so nothing repeats until the pool is used up. Any other seed is
 * a plain shuffle.
 */
export function deal(pool, count, seed, salt = '') {
  const day = dailyIndex(seed);
  if (day === null) return new Rng(seed + '|' + salt).shuffle(pool).slice(0, count);
  const perCycle = Math.max(1, Math.floor(pool.length / count));
  const cycle = Math.floor(day / perCycle);
  const slot = day - cycle * perCycle;
  const deck = new Rng(`cycle${cycle}|${salt}`).shuffle(pool);
  return deck.slice(slot * count, slot * count + count);
}

/** Day number for a daily seed like d20260131, or null for other seeds. */
export function dailyIndex(seed) {
  const m = /^d(\d{4})(\d{2})(\d{2})$/.exec(seed);
  if (!m) return null;
  return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000);
}
