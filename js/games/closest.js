import { data } from './index.js';
import { h, s, fmt } from '../ui/dom.js';
import { closestScore, percentError } from '../core/scoring.js';
import { ROUND, SECONDS, pickRound, typeKey, pretty, needle, errorText } from './rules/closest.js';

export const load = async () => (await data('closest.json')).questions;
const num = (n) => n.toLocaleString('en-US', { maximumFractionDigits: 4 });
const unit = (q) => (q.a === 1 ? q.unit.replace(/s$/, '') : q.unit);
const face = (p) => (p >= 960 ? '🎯' : p >= 800 ? '🟢' : p >= 500 ? '🟡' : p > 0 ? '🟠' : '🔴');
const word = (p) => (p >= 960 ? 'Bang on' : p >= 800 ? 'Very close' : p >= 500 ? 'In the area' : p > 0 ? 'A long way off' : 'Off the dial');

export function create(ctx) {
  const { root, seed, saved, clock, sfx, say } = ctx;
  const round = pickRound(ctx.content, seed);
  const st = { i: 0, guesses: [], phase: 'ask', left: SECONDS, text: '', ...saved };

  // the dial: the pointer rests far left, then swings to how far out you were
  const R = 84, at = (v, r) => { const a = (v * 78 * Math.PI) / 180; return [110 + Math.sin(a) * r, 106 - Math.cos(a) * r]; };
  const arc = (a, b, r) => { const [x0, y0] = at(a, r), [x1, y1] = at(b, r); return `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`; };
  const tick = (v, label) => { const [a, b] = at(v, R - 9), [c, d] = at(v, R + 9), [e, f] = at(v, R - 23); return [s('path', { d: `M${a} ${b}L${c} ${d}`, class: 'cc-tick' }), s('text', { x: e, y: f + 4, class: 'cc-lab', 'text-anchor': 'middle' }, label)]; };
  const pointer = s('g', { class: 'cc-needle' }, s('path', { d: 'M110 106L106 98L110 32L114 98Z' }));
  const dial = s('svg', { viewBox: '0 0 220 124', class: 'cc-dial', 'aria-hidden': 'true' },
    s('path', { d: arc(-1, 1, R), class: 'cc-arc' }), s('path', { d: arc(-0.301, 0.301, R), class: 'cc-arc mid' }), s('path', { d: arc(-0.05, 0.05, R), class: 'cc-arc hot' }),
    tick(-1, '÷10'), tick(-0.301, '½'), tick(0.301, '×2'), tick(1, '×10'), s('text', { x: 110, y: 12, class: 'cc-lab', 'text-anchor': 'middle' }, 'exact'), pointer, s('circle', { cx: 110, cy: 106, r: 8, class: 'cc-hub' }));
  const swing = (v, quick) => { pointer.classList.toggle('quick', !!quick); pointer.style.transform = `rotate(${v * 78}deg)`; };

  const pips = h('ol', { class: 'pips cc-pips' });
  const total = h('p', { class: 'cc-total' });
  const top = h('div', { class: 'cc-top' });
  const bottom = h('div', { class: 'cc-bottom' });
  root.append(h('div', { class: 'cc' }, h('div', { class: 'cc-head' }, pips, total), dial, top, bottom));

  const points = () => st.guesses.map((g, i) => closestScore(g, round[i].a));
  const sum = () => points().reduce((a, b) => a + b, 0);
  function head() {
    const p = points();
    pips.replaceChildren(...round.map((_, i) => h('li', { class: i < p.length ? (p[i] >= 800 ? 't2' : p[i] >= 500 ? 't3' : 'miss') : i === st.i ? 'now' : '', 'aria-label': `Question ${i + 1}: ${i < p.length ? `${p[i]} points` : i === st.i ? 'now' : 'to come'}` }, i < p.length ? String(p[i]) : '')));
    total.textContent = `${fmt(sum())} pts`;
  }

  let out, lock;
  function draw() {
    out.replaceChildren(h('b', {}, st.text ? pretty(st.text) : '\u2007'), h('span', {}, round[st.i].unit));
    lock.disabled = !(parseFloat(st.text) > 0);
  }
  function press(k) {
    if (st.phase !== 'ask') return;
    st.text = typeKey(st.text, k);
    sfx('tap');
    draw();
  }
  function ask() {
    const q = round[st.i];
    st.phase = 'ask';
    head();
    swing(-1.08, true);
    out = h('output', { class: 'cc-out', 'aria-label': 'Your guess', 'aria-live': 'polite' });
    lock = h('button', { class: 'key big primary', onclick: () => settle() }, 'Lock it in');
    const pad = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '000'].map((k) => h('button', { class: 'key', onclick: () => press(k), 'aria-label': k === '.' ? 'Decimal point' : k === '000' ? 'Three zeros' : k }, k));
    top.replaceChildren(h('h2', { class: 'cc-q' }, q.q), q.asOf ? h('p', { class: 'fine' }, `As of ${q.asOf}`) : '');
    bottom.replaceChildren(h('div', { class: 'cc-line' }, out, h('button', { class: 'key', 'aria-label': 'Delete', onclick: () => press('back') }, '⌫')), h('div', { class: 'cc-pad' }, pad), lock);
    draw();
    ctx.showTimer();
    clock.set(SECONDS, () => settle(true), st.left);
    clock.start();
    say(`Question ${st.i + 1} of ${ROUND}. ${q.q} Answer in ${q.unit}.`);
  }
  function settle(timedOut) {
    if (st.phase !== 'ask') return;
    const g = parseFloat(st.text) || 0;
    if (!g && !timedOut) return;
    clock.stop();
    st.guesses.push(g);
    st.phase = 'reveal';
    st.text = '';
    st.left = SECONDS;
    reveal();
    const p = points()[st.i];
    sfx(p >= 960 ? 'great' : p >= 500 ? 'good' : 'bad');
    ctx.save();
  }
  function reveal() {
    ctx.hideTimer();
    head();
    const q = round[st.i], g = st.guesses[st.i], p = closestScore(g, q.a);
    const next = h('button', { class: 'key big primary', onclick: advance }, st.i === ROUND - 1 ? 'See your score' : 'Next question');
    top.replaceChildren(h('p', { class: 'cc-small' }, q.q),
      h('h2', { class: 'cc-ans' }, `${num(q.a)} ${unit(q)}`), h('p', {}, q.note));
    bottom.replaceChildren(
      h('dl', { class: 'cc-res' }, h('div', {}, h('dt', {}, 'Your guess'), h('dd', {}, g ? num(g) : 'None')), h('div', {}, h('dt', {}, 'Off by'), h('dd', {}, errorText(g, q.a)))),
      h('p', { class: 'cc-pts' }, h('b', {}, `+${fmt(p)}`), h('span', {}, word(p))), next);
    requestAnimationFrame(() => requestAnimationFrame(() => swing(needle(g, q.a))));
    say(`The answer is ${num(q.a)} ${q.unit}. ${errorText(g, q.a)}. ${p} points. ${q.note}`);
    next.focus({ preventScroll: true });
  }
  function advance() {
    if (st.phase !== 'reveal') return;
    sfx('tap');
    if (st.i === ROUND - 1) return done();
    st.i++;
    ask();
    ctx.save();
  }
  function done() {
    const p = points();
    const errs = st.guesses.map((g, i) => (g ? percentError(g, round[i].a) : Infinity));
    const near = errs.filter((e) => e <= 50).length;
    const bestI = p.indexOf(Math.max(...p));
    ctx.finish({
      score: sum(), share: p.map(face).join(''),
      stats: { 'cc.bull': errs.filter((e) => e <= 1).length, 'max.ccNear': near },
      headline: sum() >= 4000 ? 'Scarily good' : sum() >= 3000 ? 'Well judged' : sum() >= 1800 ? 'Ballpark' : 'Recalibrate',
      detail: `Best guess: ${errorText(st.guesses[bestI], round[bestI].a).toLowerCase()}.`,
      review: [h('h2', {}, 'The answers'), h('ol', { class: 'rev' }, round.map((q, i) => h('li', {}, h('b', {}, `${num(q.a)} ${unit(q)}`), h('span', { class: 'pts' }, `+${fmt(p[i])}`), h('small', {}, q.q), h('small', {}, `You said ${st.guesses[i] ? num(st.guesses[i]) : 'nothing'}. ${errorText(st.guesses[i], q.a)}.`))))],
    });
  }
  return {
    start() { st.phase === 'reveal' ? reveal() : ask(); },
    holdClock: () => st.phase === 'reveal',
    resume() { if (st.phase === 'reveal') bottom.querySelector('.primary')?.focus(); },
    serialize: () => ({ ...st, left: st.phase === 'ask' ? clock.left : SECONDS }),
    onKey(e) {
      if (st.phase !== 'ask') return;
      if (/^[\d.]$/.test(e.key)) press(e.key);
      else if (e.key === ',') e.preventDefault();
      else if (e.key === 'Backspace') { e.preventDefault(); press('back'); } else if (e.key === 'Enter') { e.preventDefault(); settle(); }
    },
  };
}
