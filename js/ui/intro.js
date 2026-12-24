import { h } from './dom.js';
import { icon } from './icons.js';
import { productArt } from './art.js';
import { dailySeed, dayKey, prettyDay, seedToKey } from '../core/dates.js';
import { compare } from '../core/challenge.js';
import { shareText, challengeUrl, send, siteUrl } from './share.js';

/** One stop before a round: rules, today's status, and which way to play. */
export function introScreen(app, meta, challenge = null) {
  const st = app.state;
  const today = dayKey();
  const seed = dailySeed(today);
  const done = st.daily[today]?.[meta.id];
  const saveD = st.saves[`${meta.id}:daily`]?.seed === seed;
  const saveP = st.saves[`${meta.id}:practice`];
  const best = st.games[meta.id]?.best;
  const start = (opts) => { app.sfx('tap'); app.play(meta, opts); };

  let actions;
  let banner = null;
  if (challenge) {
    const day = seedToKey(challenge.seed);
    const isToday = challenge.seed === seed;
    // Today's daily played through a challenge link still counts as your daily.
    const mode = isToday ? 'daily' : 'challenge';
    const already = day ? st.daily[day]?.[meta.id] : null;
    const saved = st.saves[`${meta.id}:${mode}`]?.seed === challenge.seed;
    banner = h('div', { class: 'ticket' },
      h('p', { class: 'ticket-top' }, 'A coworker challenged you'),
      h('p', { class: 'ticket-score' }, meta.format(challenge.score)),
      h('p', {}, already ? `${{ win: 'You already beat that', loss: 'You are behind', tie: 'You are level' }[compare(already.score, challenge.score)]} with ${meta.format(already.score)}.` : 'Same round, same order. Beat this to win.'),
      challenge.sameContent ? null : h('p', { class: 'warn' }, 'This link was made on a different version, so your round may not match theirs exactly.'));
    actions = already
      ? [h('button', { class: 'key big', onclick: () => start({ mode: 'practice', fresh: true }) }, 'Play a practice round')]
      : [h('button', { class: 'key big primary', onclick: () => start({ mode, seed: challenge.seed, challenge: challenge.score }) }, saved ? 'Resume the challenge' : 'Accept the challenge')];
    actions.push(h('button', { class: 'key big', onclick: () => app.go(`#/g/${meta.id}`) }, `More ${meta.name}`));
  } else {
    actions = [
      done
        ? h('div', { class: 'ticket' }, h('p', { class: 'ticket-top' }, `Today's daily, ${prettyDay(today)}`), h('p', { class: 'ticket-score' }, meta.format(done.score)), h('p', { class: 'emoji', 'aria-hidden': 'true' }, done.share),
          h('div', { class: 'row' },
            h('button', { class: 'key', onclick: () => send(shareText({ meta, mode: 'daily', seed, score: done.score, share: done.share }), siteUrl()) }, icon('share'), 'Share'),
            h('button', { class: 'key', onclick: async () => { if (await send(`I got ${meta.format(done.score)} in ${meta.name}. Same round, your turn:`, challengeUrl({ meta, seed, score: done.score }))) app.count({ 'ch.sent': 1 }); } }, icon('duel'), 'Challenge')))
        : h('button', { class: 'key big primary', onclick: () => start({ mode: 'daily', seed }) }, saveD ? "Resume today's daily" : "Play today's daily"),
      h('button', { class: `key big ${done ? 'primary' : ''}`, onclick: () => start({ mode: 'practice' }) }, saveP ? 'Resume practice' : 'Practice'),
      saveP ? h('button', { class: 'link', onclick: () => start({ mode: 'practice', fresh: true }) }, 'Start a new practice round') : null,
    ];
  }

  const el = h('main', { class: 'page intro' },
    app.header({ title: meta.name }),
    h('div', { class: 'intro-body' },
      h('div', { class: 'plinth' }, productArt(meta.id)),
      h('div', { class: 'intro-text' },
        banner,
        h('ul', { class: 'how' }, meta.how.map((x) => h('li', {}, x))),
        meta.note ? h('p', { class: 'fine' }, meta.note) : null,
        h('div', { class: 'stack' }, actions),
        best ? h('p', { class: 'fine' }, `Your best: ${meta.format(best)}`) : null)));
  return {
    el, title: meta.name,
    onKey(e) { if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') el.querySelector('.key.primary')?.click(); },
  };
}
