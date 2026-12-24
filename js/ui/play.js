// The play shell: clock, pause, save, sound, boss key. Games only handle rules
// and drawing.
import { h, say } from './dom.js';
import { icon } from './icons.js';
import { Clock } from '../core/clock.js';
import { recordRound } from '../core/progress.js';
import { compare } from '../core/challenge.js';
import { seedToKey } from '../core/dates.js';

export function playScreen(app, meta, game, opts) {
  const { mode, seed, challenge, saved, content, key } = opts;
  let paused = false;
  let started = false;
  let over = false;

  const bar = h('i', {});
  const secs = h('span', { class: 'secs' }, '');
  const timer = h('div', { class: 'timer', role: 'timer', 'aria-label': 'Time left' }, h('span', { class: 'timer-track' }, bar), secs);
  let warned = false;
  const clock = new Clock({
    onTick(left, total) {
      bar.style.transform = `scaleX(${total ? left / total : 0})`;
      const s = Math.ceil(left);
      if (secs.textContent !== String(s)) {
        secs.textContent = String(s);
        const low = s <= 5 && s > 0;
        timer.classList.toggle('low', low);
        if (low && clock.running) app.sfx('tick');
        if (s === 10 && total > 20 && !warned) { warned = true; say('10 seconds left'); }
        if (s > 10) warned = false;
      }
    },
  });

  const stage = h('div', { class: `stage stage-${meta.id}` });
  const veil = h('div', { class: 'veil', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Paused', hidden: true });
  const label = { daily: 'Daily', practice: 'Practice', challenge: 'Challenge' }[mode];
  const pauseBtn = h('button', { class: 'ib', 'aria-label': 'Pause', title: 'Pause (P)', onclick: () => pause() }, icon('pause'));
  const el = h('main', { class: `play play-${meta.id}` },
    h('header', { class: 'bar' },
      pauseBtn,
      h('h1', { class: 'bar-title', tabindex: '-1' }, meta.name, h('small', {}, challenge !== null ? `Beat ${meta.format(challenge)}` : label)),
      timer, app.bossButton()),
    stage, veil);

  const instance = game.create({
    app, meta, root: stage, seed, mode, content, clock,
    saved: saved?.state ?? null,
    reduced: app.reduced(),
    sfx: app.sfx, say,
    save, finish,
    hideTimer: () => { timer.style.visibility = 'hidden'; },
    showTimer: () => { timer.style.visibility = ''; },
  });

  stage.game = instance; // lets the browser tests reach the simulation

  function save() {
    if (over || !started) return;
    app.state.saves[key] = { seed, challenge, state: JSON.parse(JSON.stringify(instance.serialize())) };
    app.save();
  }
  function pause(auto = false) {
    if (paused || over || !started) return;
    paused = true;
    clock.pause();
    instance.pause?.();
    save();
    showVeil(auto ? 'Paused while you were away' : 'Paused');
  }
  function resume() {
    if (!paused) return;
    paused = false;
    veil.hidden = true;
    stage.inert = false;
    if (!instance.holdClock?.()) clock.start();
    instance.resume?.();
  }
  function showVeil(title) {
    stage.inert = true;
    const go = h('button', { class: 'key big primary', onclick: resume }, 'Resume');
    const snd = () => app.state.settings.sound;
    const sndBtn = h('button', { class: 'key big', onclick: () => {
      app.state.settings.sound = !snd();
      app.applySettings(); app.save(); app.sfx('good');
      sndBtn.replaceChildren(icon(snd() ? 'sound' : 'mute'), snd() ? 'Sound is on' : 'Sound is off');
    } }, icon(snd() ? 'sound' : 'mute'), snd() ? 'Sound is on' : 'Sound is off');
    veil.replaceChildren(h('div', { class: 'card' }, h('h2', {}, title), h('p', {}, 'Your round is saved.'),
      h('div', { class: 'stack' }, go, sndBtn, h('button', { class: 'key big', onclick: () => app.go('#/') }, 'Leave and finish later'))));
    veil.hidden = false;
    go.focus();
  }

  function finish(res) {
    if (over) return;
    over = true;
    clock.stop();
    delete app.state.saves[key];
    const day = seedToKey(seed);
    const outcome = challenge === null ? null : compare(res.score, challenge);
    // If the page sat open past midnight, the daily still belongs to its own day.
    const change = recordRound(app.state, {
      game: meta.id, mode, score: res.score, par: meta.par, share: res.share, stats: res.stats,
      day: mode === 'daily' ? day : undefined, today: app.today(), won: outcome === 'win',
    });
    app.save();
    app.sfx(outcome === 'loss' ? 'bad' : 'win');
    app.showResult({ meta, mode, seed, challenge, outcome, change, ...res });
  }

  // A round starts from the button that opened it, so the keyboard and audio are allowed.
  queueMicrotask(() => {
    if (over) return;
    started = true;
    instance.start();
    if (saved && !over) { pause(); veil.querySelector('h2').textContent = 'Welcome back'; }
  });

  return {
    el, title: meta.name, focus: false,
    onHide: () => pause(true),
    onKey(e) {
      if (paused) return;
      if (e.key.toLowerCase() === 'p' && !(e.target instanceof HTMLInputElement)) return pause();
      instance.onKey?.(e);
    },
    destroy() {
      if (!over) { clock.pause(); save(); }
      clock.stop();
      instance.destroy?.();
    },
  };
}
