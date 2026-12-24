import { h, s, fmt } from './dom.js';
import { GAMES } from '../games/index.js';
import { TIER_NAMES, levelFromXp } from '../core/scoring.js';
import { addDays, prettyDay, dayKey } from '../core/dates.js';
import { liveStreak } from '../core/progress.js';

const TOPICS = { nba: 'NBA', movies: 'Movies', music: 'Music', food: 'Food', gym: 'Gym', geo: 'Geography', brands: 'Brands' };

/** One series, so one hue. Each chart carries a caption and a data table. */
function figure(title, chart, head, rows) {
  const tip = h('p', { class: 'tip', 'aria-hidden': 'true' }, '\u00a0');
  const show = (e) => { const t = e.target.closest?.('[data-tip]'); if (t) tip.textContent = t.dataset.tip; };
  return h('figure', { class: 'fig', onpointerover: show, onclick: show, onpointerleave: () => { tip.textContent = '\u00a0'; } },
    h('figcaption', {}, h('h2', {}, title), tip), chart,
    h('details', {}, h('summary', {}, 'Show as a table'),
      h('table', {}, h('thead', {}, h('tr', {}, head.map((x) => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c, i) => h(i ? 'td' : 'th', i ? {} : { scope: 'row' }, String(c)))))))));
}

function columns(points) {
  const W = 340, H = 132, base = 108, max = Math.max(4, ...points.map((p) => p.n));
  const step = W / points.length, bw = Math.min(16, step - 4);
  const peak = points.reduce((a, b) => (b.n > a.n ? b : a));
  const g = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `Rounds per day. Busiest day ${prettyDay(peak.d)} with ${peak.n}.` });
  g.append(s('line', { x1: 0, x2: W, y1: base, y2: base, class: 'axis' }));
  points.forEach((p, i) => {
    const x = i * step + (step - bw) / 2, hgt = (p.n / max) * 88, r = Math.min(4, hgt);
    if (p.n) g.append(s('path', { class: 'mark', d: `M${x} ${base}v${-(hgt - r)}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}v${hgt - r}z` }));
    g.append(s('rect', { x: i * step, y: 0, width: step, height: H, fill: 'transparent', 'data-tip': `${prettyDay(p.d)}: ${p.n} round${p.n === 1 ? '' : 's'}` }));
    if (p === peak && p.n) g.append(s('text', { x: x + bw / 2, y: base - hgt - 6, 'text-anchor': 'middle', class: 'val' }, String(p.n)));
    if (i === 0 || i === points.length - 1 || i === 7) g.append(s('text', { x: i === 0 ? 0 : i === points.length - 1 ? W : x + bw / 2, y: H - 6, 'text-anchor': i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle', class: 'lab' }, i === points.length - 1 ? 'Today' : prettyDay(p.d)));
  });
  return g;
}

function bars(rows) {
  const max = Math.max(1, ...rows.map((r) => r.v));
  return h('div', { class: 'hbars' }, rows.map((r) => h('div', { class: 'hbar', 'data-tip': r.tip },
    h('span', { class: 'hb-l' }, r.label), h('span', { class: 'ht' }, h('i', { vars: { '--p': r.v / max } })), h('span', { class: 'hv' }, r.text))));
}

function spark(g, scores) {
  const W = 150, H = 56, max = Math.max(...scores, 1), min = Math.min(...scores, 0);
  const x = (i) => 6 + (scores.length === 1 ? (W - 12) / 2 : (i / (scores.length - 1)) * (W - 12));
  const y = (v) => H - 8 - ((v - min) / (max - min || 1)) * (H - 18);
  const el = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `${g.name}: last ${scores.length} scores, latest ${g.format(scores.at(-1))}` });
  el.append(s('line', { x1: 0, x2: W, y1: H - 8, y2: H - 8, class: 'axis' }));
  if (scores.length > 1) el.append(s('polyline', { class: 'line', points: scores.map((v, i) => `${x(i)},${y(v)}`).join(' ') }));
  el.append(s('circle', { class: 'dot', cx: x(scores.length - 1), cy: y(scores.at(-1)), r: 4.5 }));
  scores.forEach((v, i) => el.append(s('rect', { x: x(i) - (W / scores.length) / 2, y: 0, width: W / scores.length, height: H, fill: 'transparent', 'data-tip': `${g.name}: ${g.format(v)}` })));
  return el;
}

export default function statsScreen(app) {
  const st = app.state;
  const today = dayKey();
  const rounds = GAMES.reduce((n, g) => n + (st.games[g.id]?.plays ?? 0), 0);
  const body = [];
  const lvl = levelFromXp(st.xp);
  if (!rounds) {
    body.push(h('div', { class: 'empty' }, h('p', {}, 'Nothing to chart yet. Finish a round and it shows up here.'),
      h('button', { class: 'key big primary', onclick: () => app.randomGame() }, 'Play something')));
  } else {
    const dailies = Object.values(st.daily).reduce((n, d) => n + Object.keys(d).length, 0);
    body.push(h('dl', { class: 'tiles' }, [['Level', lvl.level], ['Rounds', fmt(rounds)], ['Dailies', fmt(dailies)], ['Streak', `${liveStreak(st, today)}`], ['Best streak', st.streak.best]].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, String(v))))));

    const days = Array.from({ length: 14 }, (_, i) => ({ d: addDays(today, i - 13), n: 0 }));
    const at = Object.fromEntries(days.map((d) => [d.d, d]));
    for (const r of st.history) if (at[r.d]) at[r.d].n++;
    body.push(figure('Rounds in the last 14 days', columns(days), ['Day', 'Rounds'], days.map((d) => [prettyDay(d.d), d.n])));

    const per = GAMES.map((g) => ({ g, sc: st.history.filter((r) => r.g === g.id).map((r) => r.s).slice(-20) })).filter((x) => x.sc.length);
    body.push(figure('Recent scores by game', h('div', { class: 'multiples' }, per.map(({ g, sc }) => h('div', {}, h('p', { class: 'mult-h' }, h('b', {}, g.name), h('span', {}, `Best ${g.format(st.games[g.id].best)}`)), spark(g, sc)))),
      ['Game', 'Rounds', 'Average', 'Best'], per.map(({ g }) => { const x = st.games[g.id]; return [g.name, x.plays, x.plays ? g.format(x.total / x.plays) : '', g.format(x.best)]; })));

    const tiers = [1, 2, 3, 4, 5].map((t) => ({ label: `${t} ${TIER_NAMES[t]}`, v: st.counters[`dc.t${t}`] ?? 0 }));
    const total = tiers.reduce((n, t) => n + t.v, 0);
    if (total) {
      for (const t of tiers) { t.text = String(t.v); t.tip = `${t.label}: ${t.v} of ${total} answers`; }
      body.push(figure('Deep Cut answers by estimated rarity', bars(tiers), ['Tier', 'Answers'], tiers.map((t) => [t.label, t.v])));
      const topics = Object.entries(TOPICS).map(([id, label]) => ({ label, asked: st.counters[`dc.asked.${id}`] ?? 0, hit: st.counters[`dc.hit.${id}`] ?? 0 })).filter((t) => t.asked)
        .map((t) => ({ ...t, v: t.hit / t.asked, text: `${Math.round((t.hit / t.asked) * 100)}%`, tip: `${t.label}: ${t.hit} answered of ${t.asked}` })).sort((a, b) => b.v - a.v);
      if (topics.length) body.push(figure('Deep Cut prompts answered, by topic', bars(topics), ['Topic', 'Answered', 'Asked'], topics.map((t) => [t.label, t.hit, t.asked])));
    }
  }
  body.push(h('p', { class: 'fine' }, 'Drawn from data on this device only. '), h('button', { class: 'key', onclick: () => app.go('#/settings') }, 'Export or import save data'));
  return { el: h('main', { class: 'page stats' }, app.header({ title: 'Stats' }), body), title: 'Stats' };
}
