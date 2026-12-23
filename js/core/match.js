// Fuzzy answer matching for Deep Cut.

const SPECIAL = { ø: 'o', đ: 'd', ł: 'l', ß: 'ss', æ: 'ae', œ: 'oe', ı: 'i', ð: 'd', þ: 'th', $: 's' };

/** Lowercase, strip accents and punctuation, drop a leading article. */
export function normalize(s) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[øđłßæœıðþ$]/g, (c) => SPECIAL[c])
    .replace(/&/g, ' and ')
    .replace(/['’‘ʻʼ`".!]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^(the|an?) (?=.)/, '');
}
const squash = (s) => s.replace(/ /g, '');
const digits = (s) => s.replace(/\D/g, '');

/** Edit distance with adjacent swaps counted once. Stops early past `max`. */
export function editDistance(a, b, max = Infinity) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = null;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v);
      if (v < low) low = v;
    }
    if (low > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

/** Typos allowed for a word of this length. Short words must be exact. */
export function tolerance(len) {
  if (len <= 4) return 0;
  if (len <= 7) return 1;
  if (len <= 12) return 2;
  return 3;
}

const SUFFIX = new Set(['jr', 'sr', 'ii', 'iii', 'iv']);

export class Matcher {
  /** @param {{people?:boolean, answers:Array}} category */
  constructor(category) {
    this.entries = category.answers.map(([name, tier, aliases = []]) => ({ name, tier, aliases }));
    this.exact = new Map();
    this.last = new Map();
    this.first = new Map();
    for (const e of this.entries) {
      for (const label of [e.name, ...e.aliases]) this.#claim(this.exact, squash(normalize(label)), e);
      if (!category.people) continue;
      const parts = normalize(e.name).split(' ');
      while (parts.length > 2 && SUFFIX.has(parts.at(-1))) parts.pop();
      if (parts.length < 2) continue;
      // "van exel" as well as "exel"; "abdul jabbar" as well as "jabbar"
      for (let i = 1; i < parts.length; i++) this.#claim(this.last, parts.slice(i).join(''), e);
      const f = parts[0];
      if (f.length >= 4) this.first.set(f, [...(this.first.get(f) ?? []), e]);
    }
  }
  /** Keep the best-known entry when two share a key. */
  #claim(map, key, e) {
    if (!key) return;
    const had = map.get(key);
    if (!had || e.tier < had.tier) map.set(key, e);
  }

  /**
   * @returns {{status:'hit', entry, how:'exact'|'last'|'first'|'typo'}
   *   |{status:'ambiguous', hint}|{status:'near'}|{status:'miss'}|{status:'empty'}}
   */
  find(input) {
    const norm = normalize(input);
    const q = squash(norm);
    if (!q) return { status: 'empty' };
    let e = this.exact.get(q);
    if (e) return { status: 'hit', entry: e, how: 'exact' };
    // plural or singular of a listed answer
    for (const v of [q + 's', q + 'es', q.replace(/s$/, ''), q.replace(/es$/, ''), q.replace(/ies$/, 'y')]) {
      if (v !== q && v.length > 2 && (e = this.exact.get(v))) return { status: 'hit', entry: e, how: 'exact' };
    }
    if ((e = this.last.get(q))) return { status: 'hit', entry: e, how: 'last' };
    const firsts = this.first.get(q);
    if (firsts?.length === 1) return { status: 'hit', entry: firsts[0], how: 'first' };
    if (firsts) return { status: 'ambiguous', hint: norm };

    const typo = this.#closest(q, this.exact) ?? this.#closest(q, this.last);
    if (typo?.ok) return { status: 'hit', entry: typo.entry, how: 'typo' };
    return { status: typo ? 'near' : 'miss' };
  }

  #closest(q, map) {
    const nums = digits(q);
    let best = null;
    for (const [key, entry] of map) {
      // Sequels and numbers must match: "Toy Story 4" is not "Toy Story 3".
      if (digits(key) !== nums) continue;
      const tol = tolerance(Math.min(key.length, q.length));
      if (!tol) continue;
      const d = editDistance(q, key, tol + 1);
      if (d > tol + 1) continue;
      const ok = d <= tol && (key[0] === q[0] || q.length > 7);
      if (!best || (ok && !best.ok) || (ok === best.ok && (d < best.d || (d === best.d && entry.tier < best.entry.tier)))) {
        best = { entry, d, ok };
      }
    }
    return best;
  }
}
