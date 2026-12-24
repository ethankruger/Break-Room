// Game registry. Rules text lives here so the home and intro screens never need
// to load a game's code.
import { fmt } from '../ui/dom.js';

const cache = new Map();
/** Fetch a content file once. Paths are relative to the site root. */
export function data(path) {
  if (!cache.has(path)) {
    const p = fetch(new URL(`../../data/${path}`, import.meta.url)).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${path}`);
      return r.json();
    });
    p.catch(() => cache.delete(path));
    cache.set(path, p);
  }
  return cache.get(path);
}

export const GAMES = [
  {
    id: 'deepcut', slot: 1, name: 'Deep Cut', tag: 'Rare answers sink you deeper',
    how: ['Seven prompts, 25 seconds each. Type anything that fits.', 'Obvious answers drop you 100 m. The rarest drop you 600 m.', 'Your first correct answer counts, so think before you sink.'],
    note: 'Rarity ratings are our own estimates, not survey data.',
    par: 1500, solid: true, format: (s) => `${fmt(s)} m`, unit: 'depth',
    load: () => import('./deepcut.js'),
  },
  {
    id: 'closest', slot: 2, name: 'Closest Call', tag: 'Five numbers, one good guess each',
    how: ['Five questions with a number for an answer.', 'Up to 1,000 points each. Half and double cost the same.', 'Ten times out scores nothing.'],
    par: 3200, format: (s) => `${fmt(s)} pts`, unit: 'points',
    load: () => import('./closest.js'),
  },
  {
    id: 'higherlower', slot: 3, name: 'Higher or Lower', tag: 'One wrong call ends the run',
    how: ['Is the next one higher or lower than the last?', 'Gaps get smaller as your streak grows.', 'One wrong answer ends it, or the 100 second clock does.'],
    par: 9, format: (s) => `${fmt(s)} in a row`, unit: 'streak',
    load: () => import('./higherlower.js'),
  },
  {
    id: 'timeline', slot: 4, name: 'Timeline', tag: 'Put history back in order',
    how: ['Slot each event where it belongs, earliest at the top.', 'Three mistakes and the round is over.', '110 seconds. Quick correct placements earn a little extra.'],
    par: 1000, format: (s) => `${fmt(s)} pts`, unit: 'points',
    load: () => import('./timeline.js'),
  },
  {
    id: 'stacker', slot: 5, name: 'Dock Stacker', tag: 'Drop pallets, mind the lean',
    how: ['Tap anywhere to drop the pallet.', 'The stack has real balance. Lean too far and it goes over.', 'Dead-level drops build a combo. Lose three pallets and the shift ends.'],
    par: 260, format: (s) => `${fmt(s)} pts`, unit: 'points',
    load: () => import('./stacker.js'),
  },
  {
    id: 'merge', slot: 6, name: 'Merge Crates', tag: 'Swipe, combine, fill the order',
    how: ['Swipe to slide every crate. Matching crates combine.', 'Make the crate on the order ticket for a bonus.', '110 seconds and three undos.'],
    par: 1400, format: (s) => `${fmt(s)} pts`, unit: 'points',
    load: () => import('./merge.js'),
  },
];
export const byId = Object.fromEntries(GAMES.map((g) => [g.id, g]));
