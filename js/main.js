import { Store, KEY } from './core/store.js';
import { dayKey, dailySeed, seedToKey } from './core/dates.js';
import { randomSeed } from './core/rng.js';
import { decodeChallenge } from './core/challenge.js';
import { bump, checkBadges, THEMES, themeUnlocked } from './core/progress.js';
import { GAMES, byId } from './games/index.js';
import { h, toast, say } from './ui/dom.js';
import { icon } from './ui/icons.js';
import { sfx, setSound } from './ui/audio.js';
import { Boss } from './ui/boss.js';

const root = document.getElementById('app');
let storage;
try { storage = window.localStorage; } catch { storage = { getItem() { throw new Error(); }, setItem() { throw new Error(); } }; }
const store = new Store(storage);
const mq = matchMedia('(prefers-reduced-motion: reduce)');

let screen = null; // { el, destroy?, onHide?, onKey?, title }
let ticket = 0;

const app = {
  store,
  get state() { return store.state; },
  today: () => dayKey(),
  reduced: () => mq.matches || store.state.settings.motion === 'reduce',
  sfx,
  say,
  toast,
  go: (hash) => { if (location.hash === hash) route(); else location.hash = hash; },
  save() {
    if (!store.save() && !app.warned) {
      app.warned = true;
      toast('This browser is blocking storage, so progress will be lost when you close the tab.');
    }
  },
  applySettings,
  announceBadges(list) {
    for (const b of list) toast(`Badge earned: ${b.name}`);
  },
  count(stats) {
    bump(store.state, stats);
    app.announceBadges(checkBadges(store.state, dayKey()));
    app.save();
  },
  /** Header shared by every screen. The boss key is always in the same corner. */
  header({ title, back = '#/', extra = [], onBack }) {
    return h('header', { class: 'bar' },
      h('button', { class: 'ib', 'aria-label': 'Back', onclick: () => (onBack ? onBack() : app.go(back)) }, icon('back')),
      h('h1', { class: 'bar-title', tabindex: '-1' }, title), ...extra, bossButton());
  },
  bossButton,
};

function bossButton() {
  return h('button', { class: 'ib boss-key', 'aria-label': 'Boss key: show a spreadsheet', title: 'Boss key (Esc)', onclick: () => boss.show() }, icon('sheet'));
}

function applySettings() {
  const s = store.state.settings;
  const theme = THEMES.find((t) => t.id === s.theme);
  const id = theme && themeUnlocked(store.state, theme) ? theme.id : 'canteen';
  document.documentElement.dataset.theme = id;
  document.documentElement.classList.toggle('calm', app.reduced());
  setSound(s.sound);
  const c = getComputedStyle(document.documentElement).getPropertyValue('--enamel').trim();
  if (c && !boss.on) document.querySelector('meta[name=theme-color]').content = c;
}

const boss = new Boss({
  onShow: () => { screen?.onHide?.(); app.save(); },
  onHide: () => { applySettings(); app.count({ boss: 1 }); },
});

function show(next) {
  screen?.destroy?.();
  screen = next;
  root.replaceChildren(next.el);
  document.title = next.title ? `${next.title}, Break Room` : 'Break Room';
  window.scrollTo(0, 0);
  if (next.focus !== false) (next.el.querySelector('h1') ?? next.el).focus({ preventScroll: true });
}

const failed = (retry) => ({
  title: 'Not loaded',
  el: h('main', { class: 'page' }, app.header({ title: 'Not loaded' }),
    h('p', {}, 'This part of Break Room did not load. Check your connection and try again. After one full load it works offline.'),
    h('button', { class: 'key big', onclick: retry }, 'Try again')),
});

async function route() {
  const mine = ++ticket;
  const hash = location.hash || '#/';
  const live = () => mine === ticket;
  try {
    const parts = hash.slice(2).split('/');
    if (parts[0] === 'c') {
      const ch = decodeChallenge(hash, GAMES.map((g) => g.id));
      if (!ch) {
        toast('That challenge link is incomplete. Ask for it again.');
        history.replaceState(null, '', '#/');
        return route();
      }
      const { introScreen } = await import('./ui/intro.js');
      if (live()) show(introScreen(app, byId[ch.game], ch));
    } else if (parts[0] === 'g' && byId[parts[1]]) {
      const { introScreen } = await import('./ui/intro.js');
      if (live()) show(introScreen(app, byId[parts[1]]));
    } else if (parts[0] === 'random') {
      history.replaceState(null, '', '#/');
      randomGame();
    } else if (['stats', 'badges', 'settings'].includes(parts[0])) {
      const m = await import(`./ui/${parts[0]}.js`);
      if (live()) show(m.default(app));
    } else {
      const { homeScreen } = await import('./ui/home.js');
      if (live()) show(homeScreen(app));
    }
  } catch (e) {
    console.error(e);
    if (live()) show(failed(route));
  }
}

/** Random prefers a daily you have not finished yet. */
function randomGame() {
  const done = store.state.daily[dayKey()] ?? {};
  const open = GAMES.filter((g) => !done[g.id] && g.id !== app.lastRandom);
  const pool = open.length ? open : GAMES.filter((g) => g.id !== app.lastRandom);
  const g = pool[Math.floor(Math.random() * pool.length)];
  app.lastRandom = g.id;
  app.count({ random: 1 });
  app.go(`#/g/${g.id}`);
  return g;
}
app.randomGame = randomGame;

/**
 * Start or resume a round. Runs on the same address as the intro so that the
 * browser Back button always leads out of the game.
 */
app.play = async (meta, { mode, seed, challenge = null, fresh = false }) => {
  const mine = ++ticket;
  const key = `${meta.id}:${mode}`;
  let saved = store.state.saves[key];
  if (fresh || (saved && saved.seed !== seed && mode !== 'practice')) saved = null;
  seed = saved?.seed ?? seed ?? (mode === 'daily' ? dailySeed() : randomSeed());
  try {
    const [{ playScreen }, game] = await Promise.all([import('./ui/play.js'), meta.load()]);
    const content = await game.load?.();
    if (mine === ticket) show(playScreen(app, meta, game, { mode, seed, challenge: challenge ?? saved?.challenge ?? null, saved, content, key }));
  } catch (e) {
    console.error(e);
    show(failed(() => app.play(meta, { mode, seed, challenge })));
  }
};
app.showResult = async (result) => {
  const mine = ++ticket;
  const { resultScreen } = await import('./ui/result.js');
  if (mine === ticket) show(resultScreen(app, result));
};
app.dailySeed = dailySeed;
app.seedToKey = seedToKey;

window.addEventListener('hashchange', route);
window.addEventListener('storage', (e) => {
  if (e.key === KEY && e.newValue && store.adopt(e.newValue)) { applySettings(); if (/^#?\/?$/.test(location.hash)) route(); }
});
mq.addEventListener('change', applySettings);

const leaving = () => { screen?.onHide?.(); app.save(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) leaving(); });
window.addEventListener('pagehide', leaving);
window.addEventListener('blur', () => screen?.onBlur?.());

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    e.preventDefault();
    boss.toggle();
    return;
  }
  if (boss.on) {
    if (!e.metaKey && !e.ctrlKey && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); boss.hide(); }
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  screen?.onKey?.(e);
});

applySettings();
route();
if (store.notice) toast(store.notice);
navigator.storage?.persist?.().catch(() => {});

if ('serviceWorker' in navigator) {
  let reloading = false;
  const hadWorker = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadWorker && reloading) location.reload();
  });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const offer = (w) => w.addEventListener('statechange', () => {
      if (w.state === 'installed' && navigator.serviceWorker.controller) {
        toast('A new version is ready.', { label: 'Reload', sticky: true, run: () => { reloading = true; w.postMessage('activate'); } });
      }
    });
    if (reg.installing) offer(reg.installing);
    reg.addEventListener('updatefound', () => reg.installing && offer(reg.installing));
  }).catch(() => { /* still works online */ });
}
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); app.installPrompt = e; });
