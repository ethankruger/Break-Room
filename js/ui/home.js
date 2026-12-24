import { h } from './dom.js';
import { icon } from './icons.js';
import { productArt } from './art.js';
import { GAMES } from '../games/index.js';
import { liveStreak } from '../core/progress.js';
import { levelFromXp } from '../core/scoring.js';
import { dailySeed, dayKey } from '../core/dates.js';

export function homeScreen(app) {
  const st = app.state;
  const today = dayKey();
  const done = st.daily[today] ?? {};
  const nDone = GAMES.filter((g) => done[g.id]).length;
  const lvl = levelFromXp(st.xp);
  const streak = liveStreak(st, today);
  let busy = false;

  const vend = (g, slot, then) => {
    if (busy) return;
    busy = true;
    app.sfx('vend');
    if (app.reduced()) return then();
    slot.classList.add('vending');
    setTimeout(then, 520);
  };

  const slots = GAMES.map((g) => {
    const save = st.saves[`${g.id}:daily`];
    const status = done[g.id] ? 'done' : save?.seed === dailySeed() ? 'half' : 'ready';
    const words = { done: 'Daily done', half: 'Daily started', ready: 'Daily ready' }[status];
    const best = st.games[g.id]?.best;
    const el = h('button', {
      class: `slot slot-${g.id}`,
      'aria-label': `${g.slot}. ${g.name}. ${g.tag}. ${words}${done[g.id] ? `, ${g.format(done[g.id].score)}` : ''}. ${best ? `Best ${g.format(best)}.` : 'Not played yet.'}`,
      onclick: () => vend(g, el, () => app.go(`#/g/${g.id}`)),
    },
    h('span', { class: 'cell' }, h('span', { class: 'drop' }, productArt(g.id)), h('span', { class: 'coil' })),
    h('span', { class: 'ledge' },
      h('span', { class: 'num' }, String(g.slot)),
      h('span', { class: 'what' }, h('span', { class: 'nm' }, g.name), h('span', { class: 'bs' }, best ? `Best ${g.format(best)}` : 'Not played')),
      h('span', { class: `lamp ${status}`, title: words }, status === 'done' ? icon('check') : '')));
    return el;
  });

  const nav = (label, ic, hash) => h('button', { class: 'key', onclick: () => app.go(hash) }, icon(ic), h('span', {}, label));
  const left = GAMES.length - nDone;
  const el = h('main', { class: 'home' },
    h('div', { class: 'machine' },
      h('div', { class: 'sign' }, h('h1', { tabindex: '-1' }, 'Break Room'), app.bossButton()),
      h('div', { class: 'glass', role: 'group', 'aria-label': 'Games' }, slots),
      h('div', { class: 'console' },
        h('div', { class: 'lcd' },
          h('p', { class: 'lcd-main' }, left ? `${nDone} of 6 dailies done` : 'All six dailies done'),
          h('p', { class: 'lcd-sub' },
            h('span', {}, streak ? `${streak} day streak` : 'No streak yet'),
            h('span', {}, `Level ${lvl.level}`)),
          h('div', { class: 'meter', role: 'progressbar', 'aria-label': `Level ${lvl.level} progress`, 'aria-valuenow': lvl.into, 'aria-valuemin': 0, 'aria-valuemax': lvl.need, vars: { '--p': lvl.into / lvl.need } }, h('i', {}))),
        h('button', { class: 'key random', onclick: () => {
          if (busy) return;
          if (app.reduced()) return app.randomGame();
          busy = true;
          let n = 0;
          const spin = setInterval(() => {
            slots.forEach((x, i) => x.classList.toggle('lit', i === n % 6));
            app.sfx('tick');
            if (++n > 9) { clearInterval(spin); app.randomGame(); }
          }, 60);
        } }, icon('dice'), h('span', {}, 'Random')),
        h('nav', { class: 'keys', 'aria-label': 'More' }, nav('Stats', 'chart', '#/stats'), nav('Badges', 'badge', '#/badges'), nav('Settings', 'gear', '#/settings')),
        h('div', { class: 'tray', 'aria-hidden': 'true' }, h('span', {}, left ? 'Press 1 to 6 to pick, R for random, Esc for the boss key' : 'New dailies at midnight')))));
  return {
    el, title: '',
    onKey(e) {
      if (/^[1-6]$/.test(e.key)) slots[e.key - 1].click();
      else if (e.key === 'r') el.querySelector('.random').click();
      else if (e.key.startsWith('Arrow')) {
        const i = slots.indexOf(document.activeElement);
        const cols = getComputedStyle(el.querySelector('.glass')).gridTemplateColumns.split(' ').length;
        const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key];
        const next = i < 0 ? 0 : i + d;
        if (slots[next]) { e.preventDefault(); slots[next].focus(); }
      }
    },
  };
}
