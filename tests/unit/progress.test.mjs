import test from 'node:test';
import assert from 'node:assert/strict';
import { blank } from '../../js/core/store.js';
import { BADGES, THEMES, recordRound, liveStreak, extendStreak, checkBadges, themeUnlocked } from '../../js/core/progress.js';

const round = (o = {}) => ({ game: 'deepcut', mode: 'daily', score: 1000, par: 1400, today: '2026-01-05', stats: {}, ...o });

test('there are at least 25 badges, with unique ids and names, none earned at the start', () => {
  assert.ok(BADGES.length >= 25);
  assert.equal(new Set(BADGES.map((b) => b.id)).size, BADGES.length);
  assert.equal(new Set(BADGES.map((b) => b.name)).size, BADGES.length);
  assert.deepEqual(checkBadges(blank(), '2026-01-01'), []);
});

test('a finished daily updates best, history, daily log, streak, xp and badges', () => {
  const s = blank();
  const r = recordRound(s, round({ stats: { 'dc.t5': 1, 'max.dcT5': 1 } }));
  assert.ok(r.isBest && r.streakUp && r.xp > 0);
  assert.equal(s.games.deepcut.best, 1000);
  assert.equal(s.daily['2026-01-05'].deepcut.score, 1000);
  assert.deepEqual(r.badges.map((b) => b.id).sort(), ['daily-one', 'dc-tier5', 'first-round']);
  const r2 = recordRound(s, round({ mode: 'practice', score: 900 }));
  assert.equal(r2.isBest, false);
  assert.deepEqual(r2.badges, []);
});

test('max counters keep the highest, others add up', () => {
  const s = blank();
  recordRound(s, round({ stats: { 'max.dcT5': 2, 'dc.hits': 4 } }));
  recordRound(s, round({ mode: 'practice', stats: { 'max.dcT5': 1, 'dc.hits': 3 } }));
  assert.equal(s.counters['max.dcT5'], 2);
  assert.equal(s.counters['dc.hits'], 7);
});

test('streaks: same day, next day, missed day, clock going back', () => {
  const s = blank();
  assert.equal(extendStreak(s, '2026-02-27'), true);
  assert.equal(extendStreak(s, '2026-02-27'), false);
  extendStreak(s, '2026-02-28');
  extendStreak(s, '2026-03-01');
  assert.equal(s.streak.count, 3);
  assert.equal(liveStreak(s, '2026-03-02'), 3);
  assert.equal(liveStreak(s, '2026-03-03'), 0);
  assert.equal(extendStreak(s, '2026-02-01'), false);
  extendStreak(s, '2026-03-09');
  assert.deepEqual([s.streak.count, s.streak.best], [1, 3]);
});

test('themes unlock by level or badge', () => {
  const s = blank();
  assert.deepEqual(THEMES.filter((t) => themeUnlocked(s, t)).map((t) => t.id), ['canteen', 'nightshift']);
  s.xp = 1e6;
  s.badges['streak-7'] = '2026-01-01';
  assert.ok(THEMES.every((t) => themeUnlocked(s, t)));
});
