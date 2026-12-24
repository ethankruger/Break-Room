import { h, fmt, say } from './dom.js';
import { icon } from './icons.js';
import { levelFromXp } from '../core/scoring.js';
import { shareText, challengeUrl, send, siteUrl } from './share.js';
import { GAMES } from '../games/index.js';

export function resultScreen(app, r) {
  const { meta, mode, seed, score, change, outcome, challenge } = r;
  const lvl = levelFromXp(app.state.xp);
  const verdict = outcome
    ? { win: 'You win', loss: 'They win', tie: 'Dead heat' }[outcome]
    : change.isBest && change.previousBest ? 'New best' : r.headline;
  const text = shareText({ meta, mode, seed, score, share: r.share });
  const share = () => send(text, siteUrl());
  const duel = async () => {
    if (await send(`I got ${meta.format(score)} in ${meta.name}. Same round, your turn:`, challengeUrl({ meta, seed, score }))) app.count({ 'ch.sent': 1 });
  };
  const done = app.state.daily[app.today()] ?? {};
  const next = GAMES.find((g) => !done[g.id] && g.id !== meta.id);
  const again = h('button', { class: `key big ${next && mode === 'daily' ? '' : 'primary'}`, onclick: () => app.play(meta, { mode: 'practice', fresh: true }) }, mode === 'daily' ? 'Practice round' : 'Play again');

  const el = h('main', { class: 'page result' },
    app.header({ title: meta.name }),
    h('div', { class: 'result-cols' },
      h('section', { class: 'receipt', 'aria-label': 'Result' },
        h('p', { class: 'verdict' }, verdict),
        h('p', { class: 'score' }, meta.format(score)),
        outcome ? h('table', { class: 'duel' }, h('tbody', {},
          h('tr', { class: outcome === 'win' ? 'won' : '' }, h('th', {}, 'You'), h('td', {}, meta.format(score))),
          h('tr', { class: outcome === 'loss' ? 'won' : '' }, h('th', {}, 'Coworker'), h('td', {}, meta.format(challenge))))) : null,
        r.detail ? h('p', { class: 'detail' }, r.detail) : null,
        h('p', { class: 'emoji', 'aria-hidden': 'true' }, r.share),
        h('div', { class: 'row' },
          h('button', { class: 'key', onclick: share }, icon('share'), 'Share'),
          h('button', { class: 'key', onclick: duel }, icon('duel'), outcome ? 'Send yours back' : 'Challenge')),
        h('div', { class: 'xp' },
          h('p', {}, h('b', {}, `+${change.xp} XP`), h('span', {}, change.levelUp ? `Level up. You are level ${change.levelUp}` : `Level ${lvl.level}, ${fmt(lvl.need - lvl.into)} to go`)),
          h('div', { class: 'meter', vars: { '--p': lvl.into / lvl.need } }, h('i', {})),
          change.streakUp ? h('p', { class: 'fine' }, `Streak: ${app.state.streak.count} day${app.state.streak.count === 1 ? '' : 's'}`) : null,
          change.badges.map((b) => h('p', { class: 'earned' }, icon('badge'), h('b', {}, b.name), h('span', {}, b.how))),
          change.themes.map((t) => h('p', { class: 'earned' }, icon('gear'), h('b', {}, `${t.name} theme`), h('span', {}, 'Unlocked in Settings')))),
        h('div', { class: 'stack' },
          next && mode === 'daily' ? h('button', { class: 'key big primary', onclick: () => app.go(`#/g/${next.id}`) }, `Next daily: ${next.name}`) : null,
          again,
          h('button', { class: 'key big', onclick: () => app.go('#/') }, 'Back to the machine'))),
      r.review ? h('section', { class: 'review' }, r.review) : null));
  say(`${verdict}. ${meta.format(score)}. ${r.detail ?? ''}`);
  return { el, title: `${meta.name} result`, onKey(e) { if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') el.querySelector('.key.primary').click(); } };
}
