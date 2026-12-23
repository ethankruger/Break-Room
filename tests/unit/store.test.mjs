import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, migrate, blank, SCHEMA, KEY } from '../../js/core/store.js';

const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };
const V1 = { version: 1, xp: 420, best: { deepcut: 1800, closest: 3000 }, plays: { deepcut: 4 }, sound: true, theme: 'nightshift', streak: 3, lastDaily: '2026-01-04', badges: ['first-round'], history: [{ g: 'deepcut', m: 'daily', s: 1800, d: '2026-01-04' }, { g: 'deepcut', m: 'practice', s: 200, d: '2026-01-04' }] };

test('migrates v1 all the way without losing progress', () => {
  const s = migrate(structuredClone(V1));
  assert.equal(s.v, SCHEMA);
  assert.equal(s.xp, 420);
  assert.deepEqual(s.games.deepcut, { best: 1800, plays: 4, total: 2000 });
  assert.deepEqual(s.games.closest, { best: 3000, plays: 0, total: 0 });
  assert.deepEqual(s.streak, { count: 3, best: 3, last: '2026-01-04' });
  assert.equal(s.settings.theme, 'nightshift');
  assert.equal(s.settings.sound, true);
  assert.equal(s.badges['first-round'], '2026-01-04');
});

test('migrates v2 and keeps settings', () => {
  const s = migrate({ v: 2, xp: 5, settings: { sound: false, theme: 'canteen' }, games: { merge: { best: 9, plays: 1 } }, history: [], badges: {}, daily: {} });
  assert.equal(s.v, SCHEMA);
  assert.equal(s.settings.motion, 'auto');
  assert.equal(s.games.merge.best, 9);
  assert.deepEqual(s.counters, {});
});

test('rejects newer saves and things that are not saves', () => {
  assert.throws(() => migrate({ v: SCHEMA + 1 }), /newer/);
  for (const x of [null, 5, [], {}, { v: 'x' }, { v: 0 }]) assert.throws(() => migrate(x), /not a Break Room save/);
});

test('sanitises hostile or damaged fields', () => {
  const s = migrate({ v: SCHEMA, xp: -5, settings: { theme: '"><img>', sound: 'yes' }, games: { evil: { best: 1 }, merge: { best: 'NaN' } }, daily: { nope: {}, '2026-01-01': { merge: { score: 'x' }, deepcut: { score: 5 } } }, history: [{ g: 'x' }, 7, { g: 'merge', s: 4, d: '2026-01-01', m: 'zz' }], counters: { a: 'b', c: 2 }, saves: { 'merge:daily': { seed: '../../' } }, badges: { 'x y': '2026-01-01' } });
  assert.equal(s.xp, 0);
  assert.equal(s.settings.theme, 'canteen');
  assert.equal(s.settings.sound, false);
  assert.deepEqual(Object.keys(s.games), ['merge']);
  assert.equal(s.games.merge.best, 0);
  assert.deepEqual(Object.keys(s.daily['2026-01-01']), ['deepcut']);
  assert.deepEqual(s.history, [{ g: 'merge', m: 'practice', s: 4, d: '2026-01-01' }]);
  assert.deepEqual(s.counters, { c: 2 });
  assert.deepEqual(s.saves, {});
  assert.deepEqual(s.badges, {});
});

test('export then import gives the same state', () => {
  const a = new Store(mem());
  a.state = migrate(structuredClone(V1));
  const b = new Store(mem());
  b.import(a.export());
  assert.deepEqual(b.state, a.state);
  assert.throws(() => b.import('{oops'), /not valid JSON/);
});

test('an unreadable save is set aside, not destroyed', () => {
  const st = mem({ [KEY]: '{broken' });
  const s = new Store(st);
  assert.deepEqual(s.state, blank());
  assert.ok(s.notice);
  assert.equal(st.m.get(`${KEY}.unreadable`), '{broken');
});

test('works when storage is blocked', () => {
  const s = new Store({ getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } });
  assert.equal(s.persistent, false);
  assert.equal(s.save(), false);
});
