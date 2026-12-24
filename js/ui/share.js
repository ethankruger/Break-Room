import { CONTENT_REV, encodeChallenge } from '../core/challenge.js';
import { prettyDay, seedToKey } from '../core/dates.js';
import { toast } from './dom.js';

export const siteUrl = () => location.href.split('#')[0].split('?')[0];

export function shareText({ meta, mode, seed, score, share }) {
  const day = seedToKey(seed);
  const when = mode === 'daily' && day ? `daily, ${prettyDay(day)}` : 'practice';
  return `Break Room: ${meta.name} (${when})\n${meta.format(score)}\n${share}`;
}
export const challengeUrl = (r) => encodeChallenge({ game: r.meta.id, seed: r.seed, score: r.score }, siteUrl());

/** Web Share where it exists, otherwise clipboard, otherwise a box to copy from. */
export async function send(text, url) {
  const full = `${text}\n${url}`;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ text: full });
      return true;
    } catch (e) {
      if (e.name === 'AbortError') return false;
    }
  }
  try {
    await navigator.clipboard.writeText(full);
    toast('Copied. Paste it anywhere.');
    return true;
  } catch {
    return copyFallback(full);
  }
}
function copyFallback(text) {
  const t = document.createElement('textarea');
  t.value = text;
  t.className = 'sr';
  document.body.append(t);
  t.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* not supported */ }
  t.remove();
  if (ok) toast('Copied. Paste it anywhere.');
  else window.prompt('Copy this text:', text);
  return true;
}
export { CONTENT_REV };
