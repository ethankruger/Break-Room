// XP, streaks, badges. Pure: takes save state and a finished round, updates state,
// and returns what changed so the UI can report it.
import { levelFromXp, roundXp } from './scoring.js';
import { daysBetween } from './dates.js';

export const GAME_IDS = ['deepcut', 'closest', 'higherlower', 'timeline', 'stacker', 'merge'];

const plays = (s) => GAME_IDS.reduce((n, id) => n + (s.games[id]?.plays ?? 0), 0);
const c = (s, k) => s.counters[k] ?? 0;
const best = (s, id) => s.games[id]?.best ?? 0;
const level = (s) => levelFromXp(s.xp).level;
const bestDailyDay = (s) => Math.max(0, ...Object.values(s.daily).map((d) => Object.keys(d).length));

/** `have(state)` counts toward `need`. Counters named max.* keep the highest value seen. */
export const BADGES = [
  { id: 'first-round', name: 'Clocked in', how: 'Finish a round', need: 1, have: plays },
  { id: 'all-six', name: 'One of everything', how: 'Play all six games', need: 6, have: (s) => GAME_IDS.filter((id) => s.games[id]?.plays).length },
  { id: 'rounds-25', name: 'Regular', how: 'Finish 25 rounds', need: 25, have: plays },
  { id: 'rounds-100', name: 'Part of the furniture', how: 'Finish 100 rounds', need: 100, have: plays },
  { id: 'daily-one', name: 'Daily special', how: 'Finish a daily', need: 1, have: bestDailyDay },
  { id: 'clean-sweep', name: 'Clean sweep', how: 'Finish all six dailies in one day', need: 6, have: bestDailyDay },
  { id: 'streak-3', name: 'Three day shift', how: 'Reach a 3 day streak', need: 3, have: (s) => s.streak.best },
  { id: 'streak-7', name: 'Full week', how: 'Reach a 7 day streak', need: 7, have: (s) => s.streak.best },
  { id: 'streak-30', name: 'Employee of the month', how: 'Reach a 30 day streak', need: 30, have: (s) => s.streak.best },
  { id: 'level-5', name: 'Promoted', how: 'Reach level 5', need: 5, have: level },
  { id: 'level-10', name: 'Corner office', how: 'Reach level 10', need: 10, have: level },
  { id: 'level-20', name: 'Gold watch', how: 'Reach level 20', need: 20, have: level },
  { id: 'dc-tier5', name: 'Off the menu', how: 'Give a tier 5 answer in Deep Cut', need: 1, have: (s) => c(s, 'dc.t5') },
  { id: 'dc-three', name: 'Bottom feeder', how: 'Give three tier 5 answers in one Deep Cut round', need: 3, have: (s) => c(s, 'max.dcT5') },
  { id: 'dc-seven', name: 'No bubbles', how: 'Answer all 7 prompts in one Deep Cut round', need: 7, have: (s) => c(s, 'max.dcHits') },
  { id: 'dc-abyss', name: 'Pressure tested', how: 'Reach 2,400 m in Deep Cut', need: 2400, have: (s) => best(s, 'deepcut') },
  { id: 'dc-hundred', name: 'Know-it-all', how: 'Give 100 correct Deep Cut answers', need: 100, have: (s) => c(s, 'dc.hits') },
  { id: 'cc-bullseye', name: 'Bullseye', how: 'Land within 1% in Closest Call', need: 1, have: (s) => c(s, 'cc.bull') },
  { id: 'cc-4000', name: 'Calibrated', how: 'Score 4,000 in Closest Call', need: 4000, have: (s) => best(s, 'closest') },
  { id: 'cc-steady', name: 'Steady hand', how: 'Get all five guesses within 50%', need: 5, have: (s) => c(s, 'max.ccNear') },
  { id: 'hl-10', name: 'On a roll', how: 'Reach a streak of 10 in Higher or Lower', need: 10, have: (s) => best(s, 'higherlower') },
  { id: 'hl-20', name: 'Going up', how: 'Reach a streak of 20 in Higher or Lower', need: 20, have: (s) => best(s, 'higherlower') },
  { id: 'tl-perfect', name: 'Photographic', how: 'Finish a Timeline with no mistakes', need: 1, have: (s) => c(s, 'tl.perfect') },
  { id: 'tl-hundred', name: 'Archivist', how: 'Place 100 events correctly', need: 100, have: (s) => c(s, 'tl.placed') },
  { id: 'ds-10', name: 'Forklift certified', how: 'Stack 10 pallets high', need: 10, have: (s) => c(s, 'max.dsHeight') },
  { id: 'ds-20', name: 'High bay', how: 'Stack 20 pallets high', need: 20, have: (s) => c(s, 'max.dsHeight') },
  { id: 'ds-combo', name: 'Dead level', how: 'Land 5 perfect drops in a row', need: 5, have: (s) => c(s, 'max.dsCombo') },
  { id: 'mc-128', name: 'Consolidated', how: 'Make a 128 crate', need: 128, have: (s) => c(s, 'max.mcTop') },
  { id: 'mc-512', name: 'Bulk order', how: 'Make a 512 crate', need: 512, have: (s) => c(s, 'max.mcTop') },
  { id: 'mc-pure', name: 'No returns', how: 'Make a 128 crate without using undo', need: 1, have: (s) => c(s, 'mc.pure') },
  { id: 'ch-sent', name: 'Fighting talk', how: 'Send a challenge', need: 1, have: (s) => c(s, 'ch.sent') },
  { id: 'ch-win', name: 'Bragging rights', how: 'Beat a coworker in a challenge', need: 1, have: (s) => c(s, 'ch.win') },
  { id: 'boss', name: 'Looking busy', how: 'Use the boss key', need: 1, have: (s) => c(s, 'boss') },
  { id: 'random', name: 'Surprise me', how: 'Play 5 games picked by Random', need: 5, have: (s) => c(s, 'random') },
];

export const THEMES = [
  { id: 'canteen', name: 'Canteen', rule: null },
  { id: 'nightshift', name: 'Night shift', rule: null },
  { id: 'coldstore', name: 'Cold store', rule: { level: 3 } },
  { id: 'hazard', name: 'Hazard tape', rule: { level: 5 } },
  { id: 'blueprint', name: 'Blueprint', rule: { level: 8 } },
  { id: 'jukebox', name: 'Jukebox', rule: { badge: 'streak-7' } },
  { id: 'goldwatch', name: 'Gold watch', rule: { level: 15 } },
];
export function themeUnlocked(state, theme) {
  if (!theme.rule) return true;
  return theme.rule.level ? level(state) >= theme.rule.level : !!state.badges[theme.rule.badge];
}
export const themeRule = (t) => (t.rule?.level ? `Reach level ${t.rule.level}` : `Earn ${BADGES.find((b) => b.id === t.rule?.badge)?.name}`);

export function bump(state, stats = {}) {
  for (const [k, n] of Object.entries(stats)) {
    state.counters[k] = k.startsWith('max.') ? Math.max(c(state, k), n) : c(state, k) + n;
  }
}

/** Award anything newly earned. Returns the new badges. */
export function checkBadges(state, today) {
  const fresh = BADGES.filter((b) => !state.badges[b.id] && b.have(state) >= b.need);
  for (const b of fresh) state.badges[b.id] = today;
  return fresh;
}

/** The streak as it stands today: it lapses once a whole day is missed. */
export function liveStreak(state, today) {
  const { last, count } = state.streak;
  if (!last) return 0;
  const gap = daysBetween(last, today);
  return gap <= 1 ? count : 0;
}

export function extendStreak(state, day) {
  const s = state.streak;
  const gap = s.last ? daysBetween(s.last, day) : null;
  if (gap !== null && gap <= 0) return false; // already counted, or the clock went back
  s.count = gap === 1 ? s.count + 1 : 1;
  s.best = Math.max(s.best, s.count);
  s.last = day;
  return true;
}

/**
 * Record a finished round.
 * @param round {game, mode, score, par, share, stats, day, today, won}
 */
export function recordRound(state, round) {
  const { game, mode, score, today } = round;
  const day = round.day ?? today;
  const before = levelFromXp(state.xp).level;
  const g = (state.games[game] ??= { best: 0, plays: 0, total: 0 });
  const isBest = score > g.best;
  const previousBest = g.best;
  g.best = Math.max(g.best, score);
  g.plays += 1;
  g.total += score;
  state.history.push({ g: game, m: mode, s: score, d: today });
  if (state.history.length > 1500) state.history.splice(0, state.history.length - 1500);
  bump(state, round.stats);
  if (round.won) bump(state, { 'ch.win': 1 });
  let streakUp = false;
  if (mode === 'daily') {
    (state.daily[day] ??= {})[game] = { score, share: round.share ?? '' };
    streakUp = extendStreak(state, day);
  }
  const xp = roundXp({ score, par: round.par, mode });
  state.xp += xp;
  const badges = checkBadges(state, today);
  const after = levelFromXp(state.xp).level;
  const themes = THEMES.filter((t) => (t.rule?.level > before && t.rule.level <= after) || (t.rule?.badge && badges.some((b) => b.id === t.rule.badge)));
  return { xp, isBest, previousBest, levelUp: after > before ? after : null, badges, themes, streakUp };
}
