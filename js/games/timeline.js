import { data } from './index.js';
import { h, fmt } from '../ui/dom.js';
import { CARDS, MISTAKES, SECONDS, buildRound, slotFor, cardPoints, yearText } from './rules/timeline.js';

export const load = async () => (await data('timeline.json')).events;

export function create(ctx) {
  const { root, seed, saved, clock, sfx, say } = ctx;
  const { anchor, cards } = buildRound(ctx.content, seed);
  const st = { marks: [], left: SECONDS, since: SECONDS, score: 0, ...saved };
  const misses = () => st.marks.filter((m) => !m).length;
  let ended = false;
  let timer = 0;

  const status = h('div', { class: 'tl-status' });
  const now = h('div', { class: 'tl-now' });
  const list = h('ol', { class: 'tl-list' });
  const scroll = h('div', { class: 'tl-scroll' }, list);
  root.append(h('div', { class: 'tl' }, h('div', { class: 'tl-top' }, status, now), scroll));

  function line() {
    return [{ e: anchor, m: 'start' }, ...st.marks.map((m, i) => ({ e: cards[i], m, i }))].sort((a, b) => a.e[1] - b.e[1]);
  }
  function draw(fresh = -1) {
    const n = st.marks.length;
    const card = cards[n];
    const left = MISTAKES - misses();
    status.replaceChildren(h('span', {}, `Card ${Math.min(n + 1, CARDS)} of ${CARDS}`),
      h('span', { class: 'tl-lives', 'aria-label': `${left} ${left === 1 ? 'mistake' : 'mistakes'} left` }, Array.from({ length: MISTAKES }, (_, i) => h('i', { class: i < left ? '' : 'gone', 'aria-hidden': 'true' }, i < left ? '●' : '✕'))),
      h('b', {}, `${fmt(st.score)} pts`));
    now.replaceChildren(...(card && left > 0 ? [h('p', {}, 'When did this happen?'), h('h2', {}, card[0])] : [h('h2', {}, left > 0 ? 'All placed' : 'Out of mistakes')]));
    now.classList.remove('in'); void now.offsetWidth; now.classList.add('in');
    const rows = line();
    const open = card && left > 0;
    const slot = (i) => {
      const a = rows[i - 1]?.e, b = rows[i]?.e;
      const where = !a ? `before ${yearText(b[1])}` : !b ? `after ${yearText(a[1])}` : `between ${yearText(a[1])} and ${yearText(b[1])}`;
      return h('li', { class: 'tl-slot' }, h('button', { onclick: () => place(i), 'aria-label': `Place ${where}` }, h('span', {}, !a ? 'Earlier' : !b ? 'Later' : 'Here')));
    };
    const kids = [];
    rows.forEach((r, i) => {
      if (open) kids.push(slot(i));
      kids.push(h('li', { class: `tl-row ${r.m === false ? 'bad' : r.m === true ? 'ok' : ''} ${r.i === fresh ? 'fresh' : ''}` },
        h('b', {}, yearText(r.e[1])), h('span', {}, r.e[0]), r.m === 'start' ? '' : h('i', { 'aria-label': r.m ? 'placed correctly' : 'placed wrongly' }, r.m ? '✓' : '✕')));
    });
    if (open) kids.push(slot(rows.length));
    const keep = scroll.scrollTop;
    list.replaceChildren(...kids);
    scroll.scrollTop = keep;
    if (fresh >= 0) {
      const el = list.querySelector('.fresh');
      const y = el.offsetTop - scroll.clientHeight / 2 + el.offsetHeight / 2;
      scroll.scrollTo({ top: y, behavior: ctx.reduced ? 'auto' : 'smooth' });
    }
  }
  function place(i) {
    if (ended || st.marks.length >= CARDS || misses() >= MISTAKES) return;
    clock.tick();
    if (ended) return;
    const n = st.marks.length;
    const card = cards[n];
    const right = slotFor(line().map((r) => r.e), card) === i;
    if (right) st.score += cardPoints(st.since - clock.left);
    st.marks.push(right);
    st.since = clock.left;
    sfx(right ? 'good' : 'bad');
    draw(n);
    list.querySelector('.fresh').classList.add(right ? 'pop' : 'nope');
    const over = st.marks.length >= CARDS || misses() >= MISTAKES;
    say(`${right ? 'Right' : 'Wrong'}. ${card[0]}, ${yearText(card[1])}.${over ? '' : ` Next: ${cards[n + 1][0]}`}`);
    ctx.save();
    if (over) { clock.stop(); timer = setTimeout(() => done(), 1500); } else slots()[Math.min(i, slots().length - 1)].focus({ preventScroll: true });
  }
  const slots = () => [...list.querySelectorAll('.tl-slot button')];
  function done(timeUp) {
    if (ended) return;
    ended = true;
    const right = st.marks.filter(Boolean).length;
    const perfect = right === CARDS;
    ctx.finish({
      score: st.score,
      share: st.marks.map((m) => (m ? '✅' : '❌')).join('') + (timeUp ? '⏱️' : ''),
      stats: { 'tl.perfect': perfect ? 1 : 0, 'tl.placed': right },
      headline: perfect ? 'Perfect order' : timeUp ? 'Out of time' : st.marks.length === CARDS ? 'All in place' : 'Three strikes',
      detail: `${right} of ${CARDS} placed correctly.`,
      review: [h('h2', {}, 'The timeline'), h('ol', { class: 'rev' }, line().map((r) => h('li', {}, h('b', {}, r.e[0]), h('span', { class: 'pts' }, yearText(r.e[1])), r.m === false ? h('small', {}, '✕ You put this in the wrong place') : r.m === 'start' ? h('small', {}, 'Starting card') : null)))],
    });
  }
  return {
    start() {
      if (st.marks.length >= CARDS || misses() >= MISTAKES) return done();
      draw();
      clock.set(SECONDS, () => done(true), st.left);
      clock.start();
      slots()[1]?.focus({ preventScroll: true });
      requestAnimationFrame(() => { scroll.scrollTop = (list.scrollHeight - scroll.clientHeight) / 2; });
      say(`Starting card: ${anchor[0]}, ${yearText(anchor[1])}. Place this: ${cards[st.marks.length][0]}`);
    },
    holdClock: () => st.marks.length >= CARDS || misses() >= MISTAKES,
    serialize: () => ({ ...st, left: clock.left }),
    onKey(e) {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      const all = slots();
      const i = all.indexOf(document.activeElement);
      const to = all[Math.max(0, Math.min(all.length - 1, i < 0 ? 0 : i + (e.key === 'ArrowUp' ? -1 : 1)))];
      to?.focus({ preventScroll: true });
      to?.scrollIntoView({ block: 'nearest' });
    },
    destroy() { ended = true; clearTimeout(timer); },
  };
}
