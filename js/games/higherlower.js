import { data } from './index.js';
import { h } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { SECONDS, MAX, buildRun, isRight } from './rules/higherlower.js';

export const load = async () => (await data('higherlower.json')).decks;
const show = (deck, v) => (deck.plain ? String(v) : v.toLocaleString('en-US')) + (deck.unit ? ` ${deck.unit}` : '');

export function create(ctx) {
  const { root, seed, saved, clock, sfx, say } = ctx;
  const run = buildRun(ctx.content, seed);
  const st = { i: 0, left: SECONDS, ...saved };
  let locked = false;
  let timers = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, ctx.reduced ? Math.min(ms, 500) : ms));

  const topic = h('p', { class: 'hl-topic' });
  const shaft = h('div', { class: 'hl-shaft' });
  const count = h('div', { class: 'hl-count' }, h('b', {}), h('span', {}, 'streak'));
  const up = h('button', { class: 'key big primary', onclick: () => choose('higher') });
  const down = h('button', { class: 'key big primary', onclick: () => choose('lower') });
  root.append(h('div', { class: 'hl' }, topic, h('div', { class: 'hl-wrap' }, shaft, count), h('div', { class: 'hl-keys' }, up, down)));

  const card = (item, deck, known) => h('div', { class: `hl-card ${known ? 'known' : 'mystery'}` },
    h('h2', {}, item[0]), h('p', { class: 'hl-ask' }, deck.ask), h('p', { class: 'hl-val' }, known ? show(deck, item[1]) : '?'));

  function draw(newTopic) {
    const { deck, a, b } = run[st.i];
    topic.textContent = deck.label;
    if (newTopic) { topic.classList.remove('flash'); void topic.offsetWidth; topic.classList.add('flash'); }
    shaft.replaceChildren(card(a, deck, true), card(b, deck, false));
    shaft.classList.remove('lift');
    count.firstChild.textContent = String(st.i);
    up.replaceChildren(icon('up'), deck.higher);
    down.replaceChildren(icon('down'), deck.lower);
    up.disabled = down.disabled = false;
    locked = false;
    say(`${newTopic ? `${deck.label}. ` : ''}${a[0]}: ${show(deck, a[1])}. ${b[0]}: ${deck.higher} or ${deck.lower}?`);
  }

  function choose(pick) {
    if (locked) return;
    locked = true;
    clock.pause();
    up.disabled = down.disabled = true;
    const step = run[st.i];
    const ok = isRight(step, pick);
    const el = shaft.lastChild;
    const val = el.querySelector('.hl-val');
    const { deck, b, a } = step;
    const t0 = performance.now();
    const roll = (now) => {
      const k = ctx.reduced ? 1 : Math.min(1, (now - t0) / 480);
      const v = deck.plain || k === 1 ? b[1] : Math.round(a[1] + (b[1] - a[1]) * (1 - (1 - k) ** 3));
      val.textContent = show(deck, v);
      if (k < 1 && val.isConnected) requestAnimationFrame(roll);
    };
    roll(t0);
    later(480, () => {
      el.classList.add(ok ? 'right' : 'wrong');
      el.append(h('span', { class: 'hl-mark' }, ok ? '✓ Right' : '✕ Wrong'));
      sfx(ok ? 'good' : 'bad', ok ? 1 + Math.min(st.i, 20) * 0.03 : 1);
    });
    if (ok) {
      st.i++;
      // save on the next question, so closing the tab can't undo an answer
      ctx.save();
      later(480, () => { count.firstChild.textContent = String(st.i); count.classList.remove('bump'); void count.offsetWidth; count.classList.add('bump'); });
      if (st.i >= MAX) return later(1200, () => finish('Every question answered', null));
      later(1050, () => shaft.classList.add('lift'));
      later(ctx.reduced ? 1 : 1330, () => { draw(run[st.i].deck !== deck); if (!paused) clock.start(); });
    } else {
      st.dead = { pick };
      ctx.save();
      later(1700, () => finish('', step));
    }
  }

  let paused = false;
  let ended = false;
  function finish(reason, missed) {
    if (ended) return;
    ended = true;
    const s = st.i;
    const asked = run.slice(0, s);
    const legs = Math.floor(s / 5);
    ctx.finish({
      score: s, stats: { 'hl.right': s },
      share: `${'🟦'.repeat(legs)}${'🟨'.repeat(s % 5)}${missed ? '❌' : '⏱️'}`,
      headline: s >= 20 ? 'Unstoppable' : s >= 10 ? 'On a roll' : s >= 5 ? 'Warming up' : 'Short trip',
      detail: missed ? `${missed.b[0]} got you: ${show(missed.deck, missed.b[1])}, against ${show(missed.deck, missed.a[1])} for ${missed.a[0]}.` : reason,
      review: asked.length || missed ? [h('h2', {}, 'The run'), h('ol', { class: 'rev' }, [...(missed ? [missed] : []), ...asked.toReversed().slice(0, 12)].map((q) => h('li', {},
        h('b', {}, `${q === missed ? '✕ ' : ''}${q.b[0]}`), h('span', { class: 'pts' }, show(q.deck, q.b[1])), h('small', {}, `Against ${q.a[0]}, ${show(q.deck, q.a[1])}`))))] : null,
    });
  }

  return {
    start() {
      if (st.dead) { st.i = Math.min(st.i, MAX - 1); return finish('', run[st.i]); }
      draw(true);
      clock.set(SECONDS, () => { if (!locked) finish('The clock ran out with your streak intact.', null); }, st.left);
      clock.start();
    },
    pause() { paused = true; },
    resume() { paused = false; },
    holdClock: () => locked,
    serialize: () => ({ i: st.i, dead: st.dead, left: clock.left || st.left }),
    onKey(e) {
      if (e.key === 'ArrowUp') { e.preventDefault(); choose('higher'); }
      if (e.key === 'ArrowDown') { e.preventDefault(); choose('lower'); }
    },
    destroy() { timers.forEach(clearTimeout); timers = []; ended = true; },
  };
}
