const pad = (n) => String(n).padStart(2, '0');

/** Local calendar date as YYYY-MM-DD. */
export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export const dailySeed = (key = dayKey()) => 'd' + key.replaceAll('-', '');
export const seedToKey = (seed) =>
  /^d\d{8}$/.test(seed) ? `${seed.slice(1, 5)}-${seed.slice(5, 7)}-${seed.slice(7, 9)}` : null;

const toUtc = (key) => Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10));

/** Whole days from a to b. Calendar based, so clock changes don't matter. */
export const daysBetween = (a, b) => Math.round((toUtc(b) - toUtc(a)) / 86400000);
export function addDays(key, n) {
  const d = new Date(toUtc(key) + n * 86400000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const prettyDay = (key) => `${+key.slice(8, 10)} ${MONTHS[+key.slice(5, 7) - 1]}`;
