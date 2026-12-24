// Save data: one JSON blob in localStorage, versioned, migrated on load.

export const SCHEMA = 3;
export const KEY = 'breakroom.save';
const HISTORY_CAP = 1500;
const GAMES = ['deepcut', 'closest', 'higherlower', 'timeline', 'stacker', 'merge'];

export function blank() {
  return {
    v: SCHEMA,
    xp: 0,
    settings: { sound: false, motion: 'auto', theme: 'canteen' },
    games: {}, // id -> { best, plays, total }
    daily: {}, // YYYY-MM-DD -> { id: { score, share, detail } }
    streak: { count: 0, best: 0, last: null },
    history: [], // { g, m, s, d } oldest first
    badges: {}, // id -> YYYY-MM-DD earned
    counters: {}, // lifetime tallies used by badges and charts
    saves: {}, // `${game}:${mode}` -> round in progress
  };
}

const MIGRATIONS = {
  // v1 kept flat maps and a bare streak number.
  1: (s) => {
    const games = {};
    for (const id of Object.keys({ ...s.best, ...s.plays })) {
      games[id] = { best: s.best?.[id] ?? 0, plays: s.plays?.[id] ?? 0 };
    }
    return {
      v: 2,
      xp: s.xp,
      settings: { sound: !!s.sound, theme: s.theme ?? 'canteen' },
      games,
      daily: s.daily ?? {},
      streak: { count: s.streak ?? 0, best: s.streak ?? 0, last: s.lastDaily ?? null },
      history: s.history ?? [],
      badges: Object.fromEntries((s.badges ?? []).map((id) => [id, s.lastDaily ?? '2026-01-01'])),
    };
  },
  // v3 added lifetime counters, per-game totals and the motion setting.
  2: (s) => {
    const totals = {};
    for (const h of s.history ?? []) totals[h.g] = (totals[h.g] ?? 0) + (h.s || 0);
    const games = {};
    for (const [id, g] of Object.entries(s.games ?? {})) games[id] = { ...g, total: totals[id] ?? 0 };
    return { ...s, v: 3, games, counters: {}, saves: {}, settings: { motion: 'auto', ...s.settings } };
  },
};

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const num = (x, d = 0) => (Number.isFinite(x) && x >= 0 ? x : d);
const isDay = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);

/** Bring any older save up to date and drop anything malformed. Throws if unusable. */
export function migrate(raw) {
  if (!isObj(raw)) throw new Error('That is not a Break Room save.');
  let s = raw;
  let v = Number.isInteger(s.v) ? s.v : s.version;
  if (!Number.isInteger(v) || v < 1) throw new Error('That is not a Break Room save.');
  if (v > SCHEMA) throw new Error('That save is from a newer version of Break Room.');
  while (v < SCHEMA) {
    s = MIGRATIONS[v](s);
    v = s.v;
  }
  return sanitize(s);
}

function sanitize(s) {
  const out = blank();
  out.xp = Math.floor(num(s.xp));
  if (isObj(s.settings)) {
    out.settings.sound = s.settings.sound === true;
    if (['auto', 'reduce'].includes(s.settings.motion)) out.settings.motion = s.settings.motion;
    if (/^[a-z]{2,20}$/.test(s.settings.theme)) out.settings.theme = s.settings.theme;
  }
  for (const id of GAMES) {
    const g = s.games?.[id];
    if (isObj(g)) out.games[id] = { best: num(g.best), plays: Math.floor(num(g.plays)), total: num(g.total) };
  }
  for (const [day, games] of Object.entries(isObj(s.daily) ? s.daily : {})) {
    if (!isDay(day) || !isObj(games)) continue;
    const kept = {};
    for (const id of GAMES) {
      const r = games[id];
      if (isObj(r) && Number.isFinite(r.score)) kept[id] = { score: r.score, share: String(r.share ?? '').slice(0, 400) };
    }
    if (Object.keys(kept).length) out.daily[day] = kept;
  }
  if (isObj(s.streak)) {
    out.streak = {
      count: Math.floor(num(s.streak.count)),
      best: Math.floor(Math.max(num(s.streak.best), num(s.streak.count))),
      last: isDay(s.streak.last) ? s.streak.last : null,
    };
  }
  out.history = (Array.isArray(s.history) ? s.history : [])
    .filter((h) => isObj(h) && GAMES.includes(h.g) && Number.isFinite(h.s) && isDay(h.d))
    .map((h) => ({ g: h.g, m: ['daily', 'practice', 'challenge'].includes(h.m) ? h.m : 'practice', s: h.s, d: h.d }))
    .slice(-HISTORY_CAP);
  for (const [id, d] of Object.entries(isObj(s.badges) ? s.badges : {})) {
    if (/^[a-z0-9-]{2,30}$/.test(id) && isDay(d)) out.badges[id] = d;
  }
  for (const [k, n] of Object.entries(isObj(s.counters) ? s.counters : {})) {
    if (/^[\w.-]{1,40}$/.test(k) && Number.isFinite(n)) out.counters[k] = n;
  }
  for (const [k, r] of Object.entries(isObj(s.saves) ? s.saves : {})) {
    const [id, mode] = k.split(':');
    if (GAMES.includes(id) && ['daily', 'practice', 'challenge'].includes(mode) && isObj(r) && /^[a-z0-9]{2,24}$/.test(r.seed)) out.saves[k] = r;
  }
  return out;
}

export class Store {
  constructor(storage) {
    this.storage = storage;
    this.persistent = true;
    this.notice = null;
    this.state = this.#load();
  }
  #load() {
    let text = null;
    try {
      text = this.storage.getItem(KEY);
    } catch {
      this.persistent = false;
      return blank();
    }
    if (!text) return blank();
    try {
      return migrate(JSON.parse(text));
    } catch (err) {
      // Never overwrite a save we could not read.
      try { this.storage.setItem(`${KEY}.unreadable`, text); } catch { /* storage full */ }
      this.notice = `Your saved data could not be read, so this is a fresh start. ${err.message}`;
      return blank();
    }
  }
  save() {
    try {
      this.storage.setItem(KEY, JSON.stringify(this.state));
      this.persistent = true;
    } catch {
      this.persistent = false;
    }
    return this.persistent;
  }
  /** Take on what another tab just saved, so two tabs never undo each other. */
  adopt(text) {
    try { this.state = this.parse(text); return true; } catch { return false; }
  }
  export() {
    return JSON.stringify({ app: 'break-room', ...this.state }, null, 1);
  }
  /** Read a save file without applying it. Throws a plain-language error. */
  parse(text) {
    let raw;
    try {
      raw = JSON.parse(text);
    } catch {
      throw new Error('That file is not valid JSON.');
    }
    return migrate(raw);
  }
  import(text) {
    this.state = this.parse(text);
    this.save();
  }
  reset() {
    this.state = blank();
    this.save();
  }
}
