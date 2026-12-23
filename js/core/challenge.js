// Challenge links: #/c/<game>/<seed>/<score>/<content revision>

/** Raise this when a data change alters what an existing seed deals. */
export const CONTENT_REV = 1;

export function encodeChallenge({ game, seed, score }, base = '') {
  return `${base}#/c/${game}/${encodeURIComponent(seed)}/${Math.max(0, Math.round(score)).toString(36)}/${CONTENT_REV}`;
}

/** Returns null for anything malformed, so a mangled link can't start a broken round. */
export function decodeChallenge(hash, knownGames) {
  const m = /^#\/c\/([a-z]+)\/([a-z0-9]{2,24})\/([0-9a-z]{1,6})\/(\d{1,4})$/.exec(hash);
  if (!m || !knownGames.includes(m[1])) return null;
  const score = parseInt(m[3], 36);
  if (!Number.isSafeInteger(score) || score > 5_000_000) return null;
  return { game: m[1], seed: m[2], score, sameContent: +m[4] === CONTENT_REV };
}

export function compare(mine, theirs) {
  return mine > theirs ? 'win' : mine < theirs ? 'loss' : 'tie';
}
