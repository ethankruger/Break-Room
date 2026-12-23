// Pure scoring rules, shared by games, results and tests.

export const TIER_POINTS = [0, 100, 180, 280, 420, 600];
export const TIER_NAMES = ['Missed', 'Obvious', 'Common', 'Uncommon', 'Rare', 'Deep cut'];
export const TIER_MARKS = ['✕', '●', '●●', '●●●', '●●●●', '●●●●●'];
export const tierPoints = (tier) => TIER_POINTS[tier] ?? 0;

/**
 * Closest Call: 1000 for exact, falling with the log of the ratio between guess
 * and answer. Double and half cost the same. Ten times out scores zero.
 */
export function closestScore(guess, actual) {
  if (!(guess > 0) || !(actual > 0)) return 0;
  const d = Math.abs(Math.log10(guess / actual));
  return d >= 1 ? 0 : Math.round(1000 * (1 - d) ** 2);
}
export const percentError = (guess, actual) => (Math.abs(guess - actual) / Math.abs(actual)) * 100;

/** XP needed to go from `level` to the next one. */
export const xpForLevel = (level) => 80 + (level - 1) * 40;

export function levelFromXp(xp) {
  let level = 1;
  let left = Math.max(0, Math.floor(xp) || 0);
  while (left >= xpForLevel(level)) left -= xpForLevel(level++);
  return { level, into: left, need: xpForLevel(level) };
}

/** XP for a finished round. `par` is a solid score for that game. */
export function roundXp({ score, par, mode }) {
  const quality = Math.min(2, Math.max(0, score / par));
  const base = 15 + Math.round(45 * quality);
  return mode === 'daily' ? Math.round(base * 1.5) : base;
}
