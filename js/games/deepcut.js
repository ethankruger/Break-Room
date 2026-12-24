import { data } from './index.js';
import { h, fmt } from '../ui/dom.js';
import { Matcher } from '../core/match.js';
import { TIER_NAMES, TIER_MARKS, tierPoints } from '../core/scoring.js';
import { ROUND, SECONDS, pickRound, rarerAnswers, zoneAt } from './rules/deepcut.js';
import { DeepScene } from './deepscene.js';

const TOPICS = ['nba', 'movies', 'music', 'food', 'gym', 'geo', 'brands'];
const FACE = ['🫧', '🐟', '🐠', '🐙', '🦑', '🐋'];
export const load = () => Promise.all(TOPICS.map((t) => data(`deepcut/${t}.json`)));
const MON = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const asOf = (d) => { const [y, m] = d.split('-'); return `As of ${m ? MON[+m] + ' ' : ''}${y}`; };
export const tierTag = (t) => h('span', { class: `tier t${t}` }, h('i', { 'aria-hidden': 'true' }, TIER_MARKS[t]), TIER_NAMES[t]);

export function create(ctx) {
  const { root, seed, saved, clock, sfx, say } = ctx;
  const round = pickRound(ctx.content, seed);
  /** answers[i] = { name, tier } or null for a miss */
  const st = { i: 0, answers: [], phase: 'ask', left: SECONDS, draft: '', ...saved };
  let matcher = null;
  let tries = 0;

  const canvas = h('canvas', { class: 'fill', 'aria-hidden': 'true' });
  const scene = new DeepScene(canvas, ctx);
  const pips = h('ol', { class: 'pips' });
  const panel = h('div', { class: 'dc-panel' });
  const zone = h('span', {});
  const metres = h('b', {});
  const gauge = h('div', { class: 'dc-depth', 'aria-hidden': 'true' }, metres, zone);
  root.append(canvas, h('div', { class: 'dc-ui' }, pips, panel), gauge);

  const total = () => st.answers.reduce((n, a) => n + (a ? tierPoints(a.tier) : 0), 0);
  // Keep the submarine in the clear water below the panel.
  const watch = new ResizeObserver(() => scene.keepClear(panel.offsetTop + panel.offsetHeight));
  watch.observe(panel);
  let shown = 0;
  function gaugeTo(n, instant) {
    const from = shown;
    shown = n;
    cancelAnimationFrame(gaugeTo.raf);
    const t0 = performance.now();
    const step = (now) => {
      const k = instant || ctx.reduced ? 1 : Math.min(1, Math.max(0, (now - t0) / 1200));
      const v = from + (n - from) * (1 - (1 - k) ** 3);
      metres.textContent = `${fmt(v)} m`;
      zone.textContent = zoneAt(v);
      if (k < 1) gaugeTo.raf = requestAnimationFrame(step);
    };
    step(t0);
    scene.diveTo(n, instant);
  }
  function drawPips() {
    pips.replaceChildren(...round.map((r, i) => {
      const a = st.answers[i];
      const label = i < st.answers.length ? (a ? `${TIER_NAMES[a.tier]}` : 'Missed') : i === st.i ? 'Now' : 'To come';
      return h('li', { class: i < st.answers.length ? (a ? `t${a.tier}` : 'miss') : i === st.i ? 'now' : '', 'aria-label': `Prompt ${i + 1}: ${label}` }, i < st.answers.length ? (a ? String(a.tier) : '✕') : '');
    }));
  }

  function ask() {
    const { label, cat } = round[st.i];
    matcher = new Matcher(cat);
    tries = 0;
    st.phase = 'ask';
    drawPips();
    const note = h('p', { class: 'dc-note', role: 'status' }, cat.asOf ? asOf(cat.asOf) : 'Rarer answers go deeper.');
    const input = h('input', { type: 'text', class: 'dc-input', 'aria-label': `Your answer: ${cat.prompt}`, placeholder: 'Type an answer', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'go', maxlength: '60', oninput: () => { st.draft = input.value; form.classList.remove('nope'); } });
    input.value = st.draft ?? '';
    const form = h('form', { class: 'dc-form', onsubmit: (e) => { e.preventDefault(); submit(input, note, form); } }, input, h('button', { class: 'key primary', type: 'submit' }, 'Dive'));
    panel.replaceChildren(
      h('p', { class: 'dc-topic' }, h('span', {}, `${label}, ${st.i + 1} of ${ROUND}`), h('button', { class: 'link', onclick: () => settle(null) }, 'Skip')),
      h('h2', { class: 'dc-prompt' }, cat.prompt), form, note);
    ctx.showTimer();
    clock.set(SECONDS, () => settle(null, true), st.left);
    clock.start();
    input.focus({ preventScroll: true });
    say(`Prompt ${st.i + 1} of ${ROUND}. ${label}. ${cat.prompt}`);
  }

  function submit(input, note, form) {
    const r = matcher.find(input.value);
    if (r.status === 'hit') return settle(r.entry, false, r.how);
    if (r.status === 'empty') return input.focus();
    tries++;
    sfx('bad');
    form.classList.remove('nope');
    void form.offsetWidth;
    form.classList.add('nope');
    const text = r.status === 'ambiguous' ? `More than one ${input.value.trim()}. Add a last name.`
      : r.status === 'near' ? 'Very close. Check the spelling.'
        : `✕ "${input.value.trim()}" is not on our list. Try another.`;
    note.textContent = text;
    input.select();
  }

  function settle(entry, timedOut = false, how = '') {
    if (st.phase !== 'ask') return;
    clock.stop();
    document.activeElement?.blur?.();
    st.answers.push(entry ? { name: entry.name, tier: entry.tier } : null);
    st.phase = 'reveal';
    st.draft = '';
    st.left = SECONDS;
    if (entry) { sfx(entry.tier >= 4 ? 'great' : 'good'); setTimeout(() => sfx('sonar'), 250); } else sfx('bad');
    gaugeTo(total());
    reveal(timedOut, how);
    ctx.save();
  }

  function reveal(timedOut, how) {
    st.phase = 'reveal';
    drawPips();
    ctx.hideTimer();
    const { cat } = round[st.i];
    const a = st.answers[st.i];
    const more = rarerAnswers(cat, a, seed);
    const last = st.i === ROUND - 1;
    const next = h('button', { class: 'key big primary', onclick: advance }, last ? 'Surface with your score' : 'Next prompt');
    const head = a
      ? [h('h2', { class: 'dc-got' }, a.name), h('p', { class: 'dc-gain' }, tierTag(a.tier), h('b', {}, `+${tierPoints(a.tier)} m`))]
      : [h('h2', { class: 'dc-got' }, timedOut ? 'Out of time' : 'Skipped'), h('p', { class: 'dc-gain' }, 'No change in depth')];
    panel.replaceChildren(
      h('p', { class: 'dc-topic' }, cat.prompt), ...head,
      how === 'last' || how === 'first' ? h('p', { class: 'fine' }, 'Matched by name. If a few people share it, we count the best known.') : '',
      h('p', { class: 'dc-more' }, h('span', {}, a?.tier === 5 ? 'Others down here' : 'You could have said'), h('small', {}, 'Rarity is our estimate')),
      h('ul', { class: 'dc-rare' }, more.map((m) => h('li', {}, h('span', {}, m.name), tierTag(m.tier)))),
      next);
    if (a) say(`${a.name}. ${TIER_NAMES[a.tier]}, estimated. Plus ${tierPoints(a.tier)} metres. Depth ${total()} metres.`);
    else say(`${timedOut ? 'Out of time' : 'Skipped'}. Rarer answers included ${more.map((m) => m.name).join(', ')}.`);
    setTimeout(() => next.isConnected && next.focus({ preventScroll: true }), 60);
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
    const score = total();
    const hits = st.answers.filter(Boolean);
    const t5 = hits.filter((a) => a.tier === 5).length;
    const stats = { 'dc.hits': hits.length, 'max.dcHits': hits.length, 'max.dcT5': t5 };
    for (const a of hits) stats[`dc.t${a.tier}`] = (stats[`dc.t${a.tier}`] ?? 0) + 1;
    round.forEach((r, i) => { stats[`dc.asked.${r.topic}`] = 1; if (st.answers[i]) stats[`dc.hit.${r.topic}`] = 1; });
    ctx.finish({
      score, stats,
      share: st.answers.map((a) => FACE[a?.tier ?? 0]).join(''),
      headline: score >= 2400 ? 'Pressure tested' : score >= 1400 ? 'A proper dive' : score >= 700 ? 'Getting deeper' : 'Paddling',
      detail: `${hits.length} of ${ROUND} answered. You reached ${zoneAt(score) === 'Kelp line' ? 'the kelp line' : zoneAt(score).replace(/^(?!The)(.)/, (c) => 'the ' + c.toLowerCase()).replace(/^The/, 'the')}.`,
      review: [h('h2', {}, 'Your answers'), h('ol', { class: 'rev' }, round.map((r, i) => {
        const a = st.answers[i];
        return h('li', {}, h('b', {}, a ? a.name : '✕ No answer'), h('span', { class: 'pts' }, a ? `+${tierPoints(a.tier)} m` : '0 m'),
          h('small', {}, `${r.cat.prompt}${a ? `. ${TIER_NAMES[a.tier]}` : ''}`), h('small', {}, `Rarer: ${rarerAnswers(r.cat, a, seed, 3).map((m) => m.name).join(', ')}`));
      })), h('p', { class: 'fine' }, 'Rarity tiers are our own estimates of how often people give each answer.')],
    });
  }

  return {
    start() {
      gaugeTo(total(), true);
      scene.start();
      st.phase === 'reveal' ? reveal(false, '') : ask();
    },
    onKey(e) { if (e.key === 'Enter' && !e.repeat && st.phase === 'reveal' && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); advance(); } },
    holdClock: () => st.phase === 'reveal',
    pause() { scene.stop(); },
    resume() { scene.start(); (panel.querySelector('input') ?? panel.querySelector('.key.primary'))?.focus({ preventScroll: true }); },
    serialize: () => ({ ...st, left: st.phase === 'ask' ? clock.left : SECONDS }),
    destroy() { watch.disconnect(); scene.destroy(); cancelAnimationFrame(gaugeTo.raf); },
  };
}
