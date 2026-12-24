// Merge Crates rules. A board is 16 cells of { id, v } or null.
import { Rng } from '../../core/rng.js';

export const SIZE = 4;
export const SECONDS = 110;
export const UNDOS = 3;
export const DIRS = { left: [0, -1], right: [0, 1], up: [-1, 0], down: [1, 0] };

export function newGame(seed) {
  const g = { cells: Array(16).fill(null), rng: new Rng(`${seed}|merge`).state, nextId: 1, score: 0, top: 2, order: 8, orders: 0, undos: UNDOS, undone: false, history: [], moves: 0 };
  spawn(g);
  spawn(g);
  return g;
}
function spawn(g) {
  const free = g.cells.flatMap((c, i) => (c ? [] : [i]));
  if (!free.length) return -1;
  const r = new Rng(g.rng);
  const at = r.pick(free);
  g.cells[at] = { id: g.nextId++, v: r.next() < 0.88 ? 2 : 4 };
  g.rng = r.state;
  return at;
}
/** The next order: near what is on the board now, never the same twice running. */
function nextOrder(g) {
  const r = new Rng(g.rng);
  const choices = [g.top / 2, g.top, g.top * 2].filter((v) => v >= 8 && v !== g.order);
  g.order = choices.length ? r.pick(choices) : 16;
  g.rng = r.state;
}
/** Cells of one line, starting from the wall the crates slide toward. */
function lane(dir, n) {
  return [0, 1, 2, 3].map((k) => ({ left: n * 4 + k, right: n * 4 + 3 - k, up: k * 4 + n, down: (3 - k) * 4 + n })[dir]);
}
export function slide(cells, dir) {
  const out = Array(16).fill(null);
  const moves = []; // { id, to, into? }
  const merges = []; // { at, v }
  let changed = false;
  for (let n = 0; n < SIZE; n++) {
    const at = lane(dir, n);
    let put = 0;
    let open = false; // whether the crate at put-1 may still take a merge
    for (const i of at) {
      const c = cells[i];
      if (!c) continue;
      const prev = open ? out[at[put - 1]] : null;
      if (prev && prev.v === c.v) {
        prev.v *= 2;
        open = false;
        moves.push({ id: c.id, to: at[put - 1], into: prev.id });
        merges.push({ at: at[put - 1], id: prev.id, v: prev.v });
        changed = true;
      } else {
        out[at[put]] = { ...c };
        moves.push({ id: c.id, to: at[put] });
        if (at[put] !== i) changed = true;
        put++;
        open = true;
      }
    }
  }
  return { cells: out, moves, merges, changed };
}
export const canMove = (cells) => Object.keys(DIRS).some((d) => slide(cells, d).changed);

/** Play a move in place. Returns what happened, or null if nothing could slide. */
export function play(g, dir) {
  const r = slide(g.cells, dir);
  if (!r.changed) return null;
  const { cells, rng, score, top, order, orders } = g;
  g.history.push({ cells, rng, score, top, order, orders });
  if (g.history.length > g.undos) g.history.shift();
  g.cells = r.cells;
  g.moves++;
  let gain = 0;
  let filled = 0;
  for (const m of r.merges) {
    gain += m.v;
    g.top = Math.max(g.top, m.v);
    if (m.v === g.order && !filled) filled = m.v;
  }
  if (filled) { gain += filled * 2; g.orders++; nextOrder(g); }
  g.score += gain;
  const spawned = spawn(g);
  return { ...r, gain, filled, spawned, stuck: !canMove(g.cells) };
}
export function undo(g) {
  if (!g.undos || !g.history.length) return false;
  Object.assign(g, g.history.pop());
  g.undos--;
  g.undone = true;
  if (g.history.length > g.undos) g.history = g.undos ? g.history.slice(-g.undos) : [];
  return true;
}
