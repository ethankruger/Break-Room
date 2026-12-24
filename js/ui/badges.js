import { h, fmt } from './dom.js';
import { icon } from './icons.js';
import { BADGES } from '../core/progress.js';
import { prettyDay } from '../core/dates.js';

export default function badgesScreen(app) {
  const st = app.state;
  const got = BADGES.filter((b) => st.badges[b.id]);
  const item = (b) => {
    const day = st.badges[b.id];
    const have = Math.min(b.need, b.have(st));
    return h('li', { class: day ? 'pin got' : 'pin' },
      h('span', { class: 'pin-face' }, icon(day ? 'check' : 'lock')),
      h('div', {}, h('h3', {}, b.name), h('p', {}, b.how),
        day ? h('p', { class: 'fine' }, `Earned ${prettyDay(day)}`)
          : b.need > 1 ? h('div', { class: 'pin-prog' }, h('div', { class: 'meter', vars: { '--p': have / b.need } }, h('i', {})), h('span', {}, `${fmt(have)} of ${fmt(b.need)}`)) : null));
  };
  const closest = BADGES.filter((b) => !st.badges[b.id]).sort((a, b) => b.have(st) / b.need - a.have(st) / a.need);
  const el = h('main', { class: 'page' }, app.header({ title: 'Badges' }),
    h('p', { class: 'lead' }, `${got.length} of ${BADGES.length} earned`),
    got.length ? h('ul', { class: 'pins' }, got.map(item)) : null,
    h('h2', {}, got.length ? 'Still to earn' : 'To earn'),
    h('ul', { class: 'pins' }, closest.map(item)));
  return { el, title: 'Badges' };
}
