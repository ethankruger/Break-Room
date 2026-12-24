import { h, fmt } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { SECONDS, newGame, play, undo, canMove } from './rules/merge.js';

export function create(ctx) {
  const { root, clock, sfx, say } = ctx;
  const g = ctx.saved?.g ?? newGame(ctx.seed);
  const tiles = new Map();
  let ended = false;
  let stuck = !canMove(g.cells);
  let timers = [];

  const score = h('b', { class: 'mc-score' });
  const ticket = h('div', { class: 'mc-ticket' });
  const layer = h('div', { class: 'mc-layer' });
  const board = h('div', { class: 'mc-board', role: 'group', 'aria-label': 'Crate board. Use the arrow keys.', tabindex: '0' },
    Array.from({ length: 16 }, () => h('span', { class: 'mc-bay' })), layer);
  const undoBtn = h('button', { class: 'key big', onclick: takeBack });
  const endBtn = h('button', { class: 'key big', onclick: () => finish('stuck') }, 'Finish');
  const read = h('button', { class: 'key', onclick: () => say(describe()) }, 'Read board');
  root.append(h('div', { class: 'mc' }, h('div', { class: 'mc-top' }, h('div', { class: 'mc-total' }, h('span', {}, 'Score'), score), ticket), board, h('div', { class: 'mc-keys' }, undoBtn, endBtn), h('p', { class: 'mc-read' }, read)));

  const label = (v) => String(v);
  const describe = () => [0, 1, 2, 3].map((r) => `Row ${r + 1}: ${g.cells.slice(r * 4, r * 4 + 4).map((c) => c?.v ?? 'empty').join(', ')}`).join('. ');
  function pose(el, at) { el.style.setProperty('--x', at % 4); el.style.setProperty('--y', Math.floor(at / 4)); }
  function face(el, v) { el.dataset.v = Math.min(v, 2048); el.dataset.d = String(v).length; el.firstChild.textContent = label(v); }
  function make(c, at, cls) {
    const el = h('div', { class: `mc-tile ${cls ?? ''}` }, h('span', {}, ''));
    face(el, c.v);
    pose(el, at);
    tiles.set(c.id, el);
    layer.append(el);
    return el;
  }
  function rebuild() {
    layer.replaceChildren();
    tiles.clear();
    g.cells.forEach((c, i) => c && make(c, i));
    hud();
  }
  let shownOrder = null;
  function hud() {
    score.textContent = fmt(g.score);
    if (shownOrder !== g.order) {
      shownOrder = g.order;
      ticket.replaceChildren(h('span', {}, 'Order: make a'), h('b', {}, String(g.order)), h('span', {}, `+${fmt(g.order * 2)} bonus`));
      ticket.classList.remove('in'); void ticket.offsetWidth; ticket.classList.add('in');
    }
    undoBtn.replaceChildren(icon('undo'), `Undo (${g.undos})`);
    undoBtn.disabled = !g.undos || !g.history.length;
    endBtn.hidden = !stuck;
    board.classList.toggle('stuck', stuck);
  }
  function float(text) {
    board.querySelector('.mc-float')?.remove();
    const el = h('span', { class: 'mc-float' }, text);
    board.append(el);
    timers.push(setTimeout(() => el.remove(), 900));
  }
  function move(dir) {
    if (ended) return;
    const r = play(g, dir);
    if (!r) { board.classList.remove('nudge'); void board.offsetWidth; board.classList.add('nudge'); return; }
    for (const m of r.moves) {
      const el = tiles.get(m.id);
      pose(el, m.to);
      if (m.into) { tiles.delete(m.id); el.classList.add('gone'); timers.push(setTimeout(() => el.remove(), 130)); }
    }
    for (const m of r.merges) {
      const el = tiles.get(m.id);
      timers.push(setTimeout(() => { if (!el.isConnected) return; face(el, m.v); el.classList.remove('made'); void el.offsetWidth; el.classList.add('made'); }, 90));
    }
    // a face update from an earlier, faster move must never win over this one
    timers.push(setTimeout(() => g.cells.forEach((c) => c && tiles.get(c.id) && face(tiles.get(c.id), c.v)), 100));
    make(g.cells[r.spawned], r.spawned, 'born');
    const best = Math.max(0, ...r.merges.map((m) => m.v));
    if (r.filled) { float(`Order filled +${fmt(r.filled * 2)}`); sfx('great'); } else if (best) sfx('merge', Math.min(2.4, 0.8 + Math.log2(best) * 0.12)); else sfx('slide');
    stuck = r.stuck;
    hud();
    say(`${best ? `Made ${r.merges.map((m) => m.v).join(' and ')}. ` : ''}${r.filled ? `Order filled. New order: ${g.order}. ` : ''}${stuck ? `No moves left. ${g.undos ? 'Undo or finish.' : ''}` : ''}`);
    ctx.save();
    if (stuck && !g.undos) finishSoon();
  }
  function finishSoon() { clock.stop(); timers.push(setTimeout(() => finish('stuck'), 1100)); }
  function takeBack() {
    if (ended || !undo(g)) return;
    stuck = false;
    sfx('tap');
    rebuild();
    ctx.save();
    say(`Undone. ${g.undos} left.`);
    board.focus({ preventScroll: true });
  }
  function finish(why) {
    if (ended) return;
    ended = true;
    const steps = Math.max(1, Math.min(10, Math.log2(g.top)));
    ctx.finish({
      score: g.score,
      share: `${'🟫'.repeat(steps)} top crate ${g.top}, ${g.orders} ${g.orders === 1 ? 'order' : 'orders'}`,
      stats: { 'max.mcTop': g.top, 'mc.pure': g.top >= 128 && !g.undone ? 1 : 0, 'mc.orders': g.orders },
      headline: g.top >= 256 ? 'Fully loaded' : g.top >= 128 ? 'Neat stacking' : why === 'stuck' ? 'Boxed in' : 'Truck’s leaving',
      detail: `Top crate ${g.top}. ${g.orders} ${g.orders === 1 ? 'order' : 'orders'} filled in ${g.moves} moves.`,
    });
  }

  // Swipe anywhere on the stage. The move fires as soon as the direction is clear.
  let from = null;
  const down = (e) => { if (!e.target.closest('button')) from = { x: e.clientX, y: e.clientY, id: e.pointerId }; };
  const drag = (e) => {
    if (!from || e.pointerId !== from.id) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    from = null;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  };
  const up = () => { from = null; };
  root.addEventListener('pointerdown', down);
  root.addEventListener('pointermove', drag);
  root.addEventListener('pointerup', up);
  root.addEventListener('pointercancel', up);

  return {
    start() {
      rebuild();
      clock.set(SECONDS, () => finish('time'), ctx.saved?.left ?? SECONDS);
      if (stuck && !g.undos) return finish('stuck');
      clock.start();
      board.focus({ preventScroll: true });
      say(`Order: make a ${g.order}. ${describe()}`);
    },
    pause() { from = null; },
    holdClock: () => stuck && !g.undos,
    serialize: () => ({ g, left: clock.left }),
    onKey(e) {
      const dir = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' }[e.key];
      if (dir) { e.preventDefault(); move(dir); }
      if (e.key === 'z' || e.key === 'u') takeBack();
    },
    destroy() { ended = true; timers.forEach(clearTimeout); timers = []; },
  };
}
