import test from 'node:test';
import assert from 'node:assert/strict';
import { Rng, deal, dailyIndex, hashSeed, randomSeed } from '../../js/core/rng.js';
import { dayKey, dailySeed, seedToKey, daysBetween, addDays } from '../../js/core/dates.js';
import { closestScore, levelFromXp, roundXp, tierPoints, xpForLevel, percentError } from '../../js/core/scoring.js';
import { encodeChallenge, decodeChallenge, compare } from '../../js/core/challenge.js';
import { Clock } from '../../js/core/clock.js';

test('rng: same seed, same stream; output is pinned across releases', () => {
  const a = new Rng('d20260131'), b = new Rng('d20260131');
  for (let i = 0; i < 100; i++) assert.equal(a.next(), b.next());
  assert.equal(hashSeed('d20260131'), hashSeed('d20260131'));
  assert.notEqual(hashSeed('d20260131'), hashSeed('d20260201'));
  // Pinned: changing the generator would silently change everyone's daily.
  assert.deepEqual(new Rng('break-room').shuffle([1, 2, 3, 4, 5, 6, 7, 8]), PINNED);
});
const PINNED = [3, 6, 7, 1, 4, 8, 5, 2];

test('rng: state can be saved and restored', () => {
  const a = new Rng('x');
  a.next(); a.next();
  const b = new Rng(a.state);
  assert.equal(a.next(), b.next());
});

test('rng: values are in range and roughly even', () => {
  const r = new Rng('even');
  const bins = Array(10).fill(0);
  for (let i = 0; i < 20000; i++) { const v = r.next(); assert.ok(v >= 0 && v < 1); bins[Math.floor(v * 10)]++; }
  for (const n of bins) assert.ok(Math.abs(n - 2000) < 250, `bin ${n}`);
});

test('deal: daily seeds never repeat an item inside a cycle', () => {
  const pool = Array.from({ length: 53 }, (_, i) => i);
  let day = '2026-03-01';
  while (dailyIndex(dailySeed(day)) % 10 !== 0) day = addDays(day, 1);
  const seen = new Set();
  for (let i = 0; i < 10; i++) for (const x of deal(pool, 5, dailySeed(addDays(day, i)), 's')) { assert.ok(!seen.has(x)); seen.add(x); }
  assert.equal(seen.size, 50);
});

test('deal: practice seeds are deterministic and distinct items', () => {
  const pool = Array.from({ length: 30 }, (_, i) => i);
  const a = deal(pool, 10, 'pabc');
  assert.deepEqual(a, deal(pool, 10, 'pabc'));
  assert.equal(new Set(a).size, 10);
  assert.match(randomSeed(), /^p[a-z0-9]{2,20}$/);
});

test('dates: local day keys, leap days, clock changes', () => {
  assert.equal(dayKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(dailySeed('2026-01-05'), 'd20260105');
  assert.equal(seedToKey('d20260105'), '2026-01-05');
  assert.equal(seedToKey('p20260105'), null);
  assert.equal(daysBetween('2028-02-28', '2028-03-01'), 2);
  assert.equal(daysBetween('2026-03-07', '2026-03-09'), 2);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('closest call: exact, symmetric on a log scale, zero at ten times', () => {
  assert.equal(closestScore(500, 500), 1000);
  assert.equal(closestScore(1000, 500), closestScore(250, 500));
  assert.equal(closestScore(5000, 500), 0);
  assert.equal(closestScore(50, 500), 0);
  assert.equal(closestScore(0, 500), 0);
  assert.equal(closestScore(NaN, 500), 0);
  assert.ok(closestScore(550, 500) > closestScore(600, 500));
  assert.ok(closestScore(550, 500) > 900);
  assert.equal(percentError(550, 500), 10);
});

test('deep cut: rarer always pays more', () => {
  for (let t = 1; t <= 5; t++) assert.ok(tierPoints(t) > tierPoints(t - 1));
  assert.equal(tierPoints(9), 0);
});

test('xp: levels add up and daily pays more', () => {
  assert.deepEqual(levelFromXp(0), { level: 1, into: 0, need: 80 });
  assert.equal(levelFromXp(xpForLevel(1)).level, 2);
  assert.equal(levelFromXp(xpForLevel(1) + xpForLevel(2) - 1).level, 2);
  assert.equal(levelFromXp(-5).level, 1);
  assert.ok(roundXp({ score: 10, par: 10, mode: 'daily' }) > roundXp({ score: 10, par: 10, mode: 'practice' }));
  assert.ok(roundXp({ score: 0, par: 10, mode: 'practice' }) > 0);
  assert.equal(roundXp({ score: 1e9, par: 10, mode: 'practice' }), roundXp({ score: 20, par: 10, mode: 'practice' }));
});

test('challenge links: round trip and reject junk', () => {
  const games = ['deepcut', 'merge'];
  const link = encodeChallenge({ game: 'deepcut', seed: 'pabc12', score: 2180 });
  assert.deepEqual(decodeChallenge(link, games), { game: 'deepcut', seed: 'pabc12', score: 2180, sameContent: true });
  for (const bad of ['#/c/deepcut', '#/c/nope/pabc/1/1', '#/c/deepcut/<b>/1/1', '#/c/deepcut/pabc/zzzzzz/1', '#/c/deepcut/pabc/-1/1', '#/c/merge/pabc/1', '']) {
    assert.equal(decodeChallenge(bad, games), null, bad);
  }
  assert.equal(decodeChallenge('#/c/merge/pabc/a/999', games).sameContent, false);
  assert.equal(compare(2, 1), 'win');
  assert.equal(compare(1, 2), 'loss');
  assert.equal(compare(1, 1), 'tie');
});

test('clock: pausing holds time and it ends once', () => {
  let t = 0, ended = 0;
  const c = new Clock({ now: () => t });
  c.set(10, () => ended++);
  c.start(); t = 3000; c.tick();
  assert.equal(c.left, 7);
  t = 4000; c.pause(); t = 90000;
  assert.equal(c.left, 6);
  c.start(); t = 95000; c.tick();
  assert.equal(c.left, 1);
  t = 99000; c.tick(); c.tick();
  assert.equal(ended, 1);
  assert.equal(c.running, false);
});
