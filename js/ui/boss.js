// The boss key: a plain spreadsheet that looks like work.
import { h } from './dom.js';
import { Rng } from '../core/rng.js';

const ROWS = [
  ['Facilities', 'Lease and service charge'], ['Facilities', 'Cleaning contract'], ['Facilities', 'Utilities'], ['Facilities', 'Repairs and maintenance'],
  ['IT', 'Software licences'], ['IT', 'Hardware refresh'], ['IT', 'Hosting'], ['IT', 'Support desk'],
  ['Operations', 'Freight inbound'], ['Operations', 'Freight outbound'], ['Operations', 'Packaging'], ['Operations', 'Temporary labour'], ['Operations', 'Equipment hire'],
  ['People', 'Training'], ['People', 'Recruitment'], ['People', 'Travel'], ['People', 'Safety equipment'],
  ['Sales', 'Trade shows'], ['Sales', 'Samples'], ['Sales', 'Print'], ['Admin', 'Insurance'], ['Admin', 'Legal'], ['Admin', 'Postage'], ['Admin', 'Stationery'], ['Admin', 'Bank charges'],
];
const HEAD = ['Department', 'Cost line', 'Budget', 'Actual', 'Variance', 'Var %', 'Status', 'Owner'];
const OWNERS = ['J. Ortiz', 'M. Chen', 'R. Patel', 'S. Novak', 'T. Brooks'];
const money = (n) => (n < 0 ? `(${Math.abs(n).toLocaleString('en-US')})` : n.toLocaleString('en-US'));

function build() {
  const rng = new Rng('q3');
  let tb = 0, ta = 0;
  const body = ROWS.map(([d, l], i) => {
    const b = Math.round(rng.range(18, 460)) * 100;
    const a = Math.round(b * rng.range(0.82, 1.14));
    tb += b; ta += a;
    const v = b - a;
    const p = ((v / b) * 100).toFixed(1) + '%';
    return [d, l, money(b), money(a), money(v), p, v < -b * 0.05 ? 'Review' : v < 0 ? 'Watch' : 'On track', OWNERS[i % 5]];
  });
  body.push(['Total', '', money(tb), money(ta), money(tb - ta), (((tb - ta) / tb) * 100).toFixed(1) + '%', '', '']);
  for (let i = 0; i < 14; i++) body.push(Array(8).fill(''));
  const letters = 'ABCDEFGH'.split('');
  return h('div', { class: 'xl', role: 'document', 'aria-label': 'Spreadsheet. Tap anywhere or press Escape to go back to Break Room.', tabindex: '-1' },
    h('div', { class: 'xl-title' }, h('span', { class: 'xl-dot' }), 'Q3 cost review v4 (final)', h('span', { class: 'xl-saved' }, 'Saved')),
    h('div', { class: 'xl-menu' }, ['File', 'Edit', 'View', 'Insert', 'Format', 'Data', 'Tools', 'Help'].map((x) => h('span', {}, x))),
    h('div', { class: 'xl-bar' }, h('span', { class: 'xl-ref' }, 'E8'), h('span', { class: 'xl-fx' }, 'fx'), h('span', {}, '=C8-D8')),
    h('div', { class: 'xl-grid' }, h('table', {},
      h('thead', {}, h('tr', {}, h('th', {}), letters.map((x) => h('th', { class: x === 'E' ? 'on' : '' }, x)))),
      h('tbody', {},
        h('tr', { class: 'xl-head' }, h('th', {}, '1'), HEAD.map((x) => h('td', {}, x))),
        body.map((r, i) => h('tr', { class: r[0] === 'Total' ? 'xl-total' : '' }, h('th', { class: i === 6 ? 'on' : '' }, String(i + 2)),
          r.map((c, j) => h('td', { class: [(j >= 2 && j <= 5) ? 'n' : '', i === 6 && j === 4 ? 'sel' : '', j === 4 && c.startsWith('(') ? 'neg' : ''].join(' ') }, c))))))),
    h('div', { class: 'xl-tabs' }, ['Summary', 'Q3 detail', 'Q2 detail', 'Headcount', 'Notes'].map((x, i) => h('span', { class: i === 1 ? 'on' : '' }, x)), h('span', { class: 'xl-sum' }, 'Average: 1,204   Count: 25')));
}

export class Boss {
  constructor({ onShow, onHide }) {
    this.el = document.getElementById('boss');
    this.app = document.getElementById('app');
    this.onShow = onShow;
    this.onHide = onHide;
    this.on = false;
    this.el.addEventListener('click', () => this.hide());
  }
  toggle() { this.on ? this.hide() : this.show(); }
  show() {
    if (this.on) return;
    this.on = true;
    if (!this.el.firstChild) this.el.append(build());
    this.title = document.title;
    this.focus = document.activeElement;
    this.focus?.blur?.();
    this.el.hidden = false;
    this.app.inert = true;
    document.documentElement.classList.add('bossing');
    document.title = 'Q3 cost review v4 (final)';
    document.getElementById('favicon').href = 'icons/sheet.svg';
    document.querySelector('meta[name=theme-color]').content = '#F3F4F6';
    this.el.firstChild.focus();
    this.onShow();
  }
  hide() {
    if (!this.on) return;
    this.on = false;
    this.el.hidden = true;
    this.app.inert = false;
    document.documentElement.classList.remove('bossing');
    document.title = this.title;
    document.getElementById('favicon').href = 'icons/icon.svg';
    this.focus?.focus?.();
    this.onHide();
  }
}
