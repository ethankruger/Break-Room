import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as closest from '../../js/games/rules/closest.js';
import * as hl from '../../js/games/rules/higherlower.js';
import * as tl from '../../js/games/rules/timeline.js';
import * as mg from '../../js/games/rules/merge.js';
import { Sim, balance, pallet, DOCK, STEP } from '../../js/games/rules/stacker.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../../data/${f}`, import.meta.url)));
const { questions } = json('closest.json');
const { decks } = json('higherlower.json');
const { events } = json('timeline.json');
const seeds = ['d20260105', 'd20270930', 'pabc', 'pxyz1', 'p0'];

test('closest call: same seed, same questions; neighbours in time do not repeat', () => {
  assert.deepEqual(closest.pickRound(questions, 'd20260105'), closest.pickRound(questions, 'd20260105'));
  const a = closest.pickRound(questions, 'd20260105').map((q) => q.q);
  const b = closest.pickRound(questions, 'd20260106').map((q) => q.q);
  assert.equal(new Set(a).size, 5);
  assert.ok(!(a.some((x) => b.includes(x)) && b.every((x) => a.includes(x))));
});

test('closest call: keypad builds valid numbers', () => {
  const type = (...ks) => ks.reduce(closest.typeKey, '');
  assert.equal(type('0', '0', '7'), '7');
  assert.equal(type('.', '5'), '0.5');
  assert.equal(type('1', '.', '.', '2'), '1.2');
  assert.equal(type('000'), '');
  assert.equal(type('3', '000', 'back'), '300');
  assert.equal(type('1', 'x', 'e'), '1');
  assert.equal(closest.pretty('1234567.25'), '1,234,567.25');
  assert.ok(type(...Array(30).fill('9')).length <= 12);
});

test('closest call: error wording and dial', () => {
  assert.equal(closest.errorText(110, 100), '10% over');
  assert.equal(closest.errorText(50, 100), '50% under');
  assert.equal(closest.errorText(300, 100), '3 times over');
  assert.equal(closest.errorText(0, 100), 'No guess');
  assert.equal(closest.errorText(100, 100), 'Exactly right');
  assert.equal(closest.needle(100, 100), 0);
  assert.equal(closest.needle(1000, 100), 1);
  assert.ok(closest.needle(1e9, 1) < 1.1);
});

test('higher or lower: runs are repeatable, fair and get closer together', () => {
  for (const seed of seeds) {
    const run = hl.buildRun(decks, seed);
    assert.equal(run.length, hl.MAX);
    assert.deepEqual(run.map((s) => s.b[0]), hl.buildRun(decks, seed).map((s) => s.b[0]));
    run.forEach((s, i) => {
      assert.ok(hl.clearGap(s.a[1], s.b[1], s.deck.plain), `${seed} ${s.a} ${s.b}`);
      if (i % hl.LEG) { assert.equal(s.a, run[i - 1].b); assert.equal(s.deck.id, run[i - 1].deck.id); } else if (i) assert.notEqual(s.deck.id, run[i - 1].deck.id);
      assert.notEqual(hl.isRight(s, 'higher'), hl.isRight(s, 'lower'));
    });
  }
  const spread = (from, to) => seeds.flatMap((s) => hl.buildRun(decks, s).slice(from, to)).map((s) => { const v = s.deck.items.map((x) => x[1]).sort((a, b) => a - b); return Math.abs(v.indexOf(s.a[1]) - v.indexOf(s.b[1])) / v.length; }).reduce((a, b) => a + b, 0) / (seeds.length * (to - from));
  assert.ok(spread(0, 5) > spread(20, 40) * 1.4);
});

test('timeline: rounds are full, repeatable and never ambiguous', () => {
  for (let d = 1; d <= 60; d++) {
    const seed = `d2026${String(1 + Math.floor(d / 28)).padStart(2, '0')}${String(1 + (d % 28)).padStart(2, '0')}`;
    const { anchor, cards } = tl.buildRound(events, seed);
    assert.equal(cards.length, tl.CARDS, seed);
    const years = [anchor, ...cards].map((e) => e[1]);
    assert.equal(new Set(years).size, years.length, seed);
    assert.deepEqual(tl.buildRound(events, seed).cards, cards);
  }
});
test('timeline: slots, points and year labels', () => {
  const line = [['a', -50], ['b', 100], ['c', 1900]];
  assert.equal(tl.slotFor(line, ['x', -80]), 0);
  assert.equal(tl.slotFor(line, ['x', 500]), 2);
  assert.equal(tl.slotFor(line, ['x', 2000]), 3);
  assert.equal(tl.cardPoints(0), 150);
  assert.equal(tl.cardPoints(4), 125);
  assert.equal(tl.cardPoints(60), 100);
  assert.deepEqual([-44, 79, 1066].map(tl.yearText), ['44 BC', 'AD 79', '1066']);
});

const settle = (s, sec = 1) => { for (let i = 0; i < sec / STEP; i++) s.step(); };
const land = (s, off) => { s.drop(); Object.assign(s.falling, { x: (s.blocks.at(-1)?.x ?? DOCK.x) + off, vx: 0 }); s.lean = s.leanV = 0; settle(s, 0.6); };

test('stacker: balance is centred, then tips when the load passes the edge', () => {
  const b = (x, w = 100, mass = 100) => ({ x, w, h: 40, mass });
  assert.equal(balance([]).margin, 1);
  assert.equal(balance([b(180), b(180)]).margin, 1);
  assert.ok(balance([b(180), b(210)]).margin > 0);
  // Each overhang is legal by itself, but together they pass the lower edge.
  const run = balance([b(180), b(215), b(250), b(285)]);
  assert.ok(run.margin < 0);
  assert.equal(run.side, 1);
  // A counterweight on the other side rescues the lean.
  assert.ok(balance([b(180), b(215), b(180)]).margin > balance([b(180), b(215), b(230)]).margin);
});
test('stacker: perfect drops snap, build combos and score more', () => {
  const s = new Sim('p1');
  land(s, 0); land(s, 3); 
  assert.equal(s.combo, 2);
  assert.equal(s.blocks[1].x, s.blocks[0].x);
  assert.equal(s.score, 20 + 30);
  land(s, 20);
  assert.equal(s.combo, 0);
  assert.equal(s.score, 60);
});
test('stacker: three misses end the shift, and a bad lean brings it down', () => {
  const s = new Sim('p1');
  land(s, 0);
  for (let i = 0; i < 3; i++) land(s, 300);
  assert.equal(s.over, 'lost');
  assert.equal(s.drop(), false);
  const c = new Sim('p2');
  for (let i = 0; i < 12 && !c.over; i++) land(c, 32);
  assert.equal(c.over, 'collapse');
  settle(c, 1);
  assert.ok(c.debris.length > 0 && !c.tipping);
});
test('stacker: pallets come from the seed and a save restores the stack', () => {
  assert.deepEqual(pallet('d20260105', 7), pallet('d20260105', 7));
  const s = new Sim('p3');
  land(s, 0); land(s, 10);
  const r = new Sim('p3', JSON.parse(JSON.stringify(s.serialize())));
  assert.deepEqual(r.blocks, s.blocks);
  assert.deepEqual(r.next, s.next);
  assert.equal(r.score, s.score);
});

const board = (...v) => v.map((x, i) => (x ? { id: i + 1, v: x } : null));
const vals = (cells) => cells.map((c) => c?.v ?? 0);
test('merge: each crate merges once per move, wall side first', () => {
  const r = mg.slide(board(2, 2, 2, 2, 4, 4, 8, 0, 2, 0, 0, 2, 0, 0, 0, 0), 'left');
  assert.deepEqual(vals(r.cells), [4, 4, 0, 0, 8, 8, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(vals(mg.slide(board(2, 2, 2, 0, ...Array(12).fill(0)), 'right').cells).slice(0, 4), [0, 0, 2, 4]);
  assert.deepEqual(vals(mg.slide(board(2, 0, 0, 0, 2, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0), 'down').cells).filter((_, i) => i % 4 === 0), [0, 0, 4, 4]);
  assert.equal(mg.slide(board(2, 4, 0, 0, ...Array(12).fill(0)), 'left').changed, false);
});
test('merge: same seed and moves give the same game, and undo rewinds the dice too', () => {
  const go = (g, n) => { for (let i = 0; i < n; i++) mg.play(g, ['left', 'down', 'right', 'up'][i % 4]); return g; };
  const a = go(mg.newGame('d20260105'), 30);
  assert.deepEqual(vals(a.cells), vals(go(mg.newGame('d20260105'), 30).cells));
  const before = vals(a.cells), score = a.score;
  const dir = Object.keys(mg.DIRS).find((d) => mg.play(a, d));
  const after = vals(a.cells);
  assert.ok(mg.undo(a));
  assert.deepEqual(vals(a.cells), before);
  assert.equal(a.score, score);
  mg.play(a, dir);
  assert.deepEqual(vals(a.cells), after);
  assert.ok(mg.undo(a)); assert.ok(mg.undo(a));
  assert.equal(mg.undo(a), false);
});
test('merge: orders pay double and a full board is spotted', () => {
  const g = mg.newGame('p1');
  g.cells = board(4, 4, ...Array(14).fill(0)); g.order = 8; g.score = 0;
  const r = mg.play(g, 'left');
  assert.equal(r.filled, 8);
  assert.equal(g.score, 8 + 16);
  assert.notEqual(g.order, 8);
  assert.equal(mg.canMove(board(2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2)), false);
});
