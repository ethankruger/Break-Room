import { deal } from '../../core/rng.js';
export const ROUND = 5;
export const SECONDS = 20;
export const pickRound = (questions, seed) => deal(questions, ROUND, seed, 'closest');

/** Apply a key press to the typed number. Keeps it a valid positive decimal. */
export function typeKey(text, key) {
  if (key === 'back') return text.slice(0, -1);
  if (key === '.') return text.includes('.') ? text : (text || '0') + '.';
  if (!/^(\d|000)$/.test(key)) return text;
  if (key === '000' && !text) return text;
  const next = text === '0' ? key.replace(/^0+(?=.)/, '') : text + key;
  const [whole, frac = ''] = next.split('.');
  return whole.length > 12 || frac.length > 4 ? text : next;
}
/** Group thousands while typing, without touching the decimals. */
export function pretty(text) {
  const [whole, frac] = text.split('.');
  const w = whole.replace(/\B(?=(\d{3})+$)/g, ',');
  return frac === undefined ? w : `${w}.${frac}`;
}
/** Needle position from -1 (ten times under) to 1 (ten times over). */
export const needle = (guess, actual) => (guess > 0 ? Math.max(-1.08, Math.min(1.08, Math.log10(guess / actual))) : -1.08);
export function errorText(guess, actual) {
  if (!(guess > 0)) return 'No guess';
  if (guess === actual) return 'Exactly right';
  const r = guess / actual;
  const side = r > 1 ? 'over' : 'under';
  const pct = Math.abs(r - 1) * 100;
  if (r >= 3) return `${r >= 100 ? 'Over 100' : r.toFixed(r < 10 ? 1 : 0)} times over`.replace('.0 ', ' ');
  return `${pct < 1 ? pct.toFixed(1) : Math.round(pct)}% ${side}`;
}
