import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Matcher, normalize, editDistance, tolerance } from '../../js/core/match.js';

const cats = {};
for (const f of readdirSync('data/deepcut')) for (const c of JSON.parse(readFileSync(`data/deepcut/${f}`)).categories) cats[c.id] = c;
const hit = (id, q) => { const r = new Matcher(cats[id]).find(q); return r.status === 'hit' ? r.entry.name : r.status; };

test('normalize: accents, punctuation, articles', () => {
  assert.equal(normalize("  The  Café & Bar! "), 'cafe and bar');
  assert.equal(normalize('Dončić'), 'doncic');
  assert.equal(normalize('Öland'), 'oland');
  assert.equal(normalize("Shaquille O'Neal"), 'shaquille oneal');
  assert.equal(normalize('The'), 'the');
});

test('edit distance: basics, swaps, early exit', () => {
  assert.equal(editDistance('kitten', 'sitting'), 3);
  assert.equal(editDistance('brocolli', 'broccoli'), 2);
  assert.equal(editDistance('teh', 'the'), 1);
  assert.equal(editDistance('abc', 'abcdefgh', 2), 3);
  assert.equal(tolerance(4), 0);
});

test('typos', () => {
  assert.equal(hit('food-veg', 'brocolli'), 'Broccoli');
  assert.equal(hit('food-cheese', 'mozarella'), 'Mozzarella');
  assert.equal(hit('nba-intl', 'antetokounmpo'), 'Giannis Antetokounmpo');
  assert.equal(hit('nba-intl', 'antetokumpo'), 'Giannis Antetokounmpo');
  assert.equal(hit('brand-cars', 'lamborgini'), 'Lamborghini');
  assert.equal(hit('geo-capitals', 'reykjavic'), 'Reykjavik');
});

test('aliases and plurals', () => {
  assert.equal(hit('nba-hof', 'dr j'), 'Julius Erving');
  assert.equal(hit('nba-allstar', 'CP3'), 'Chris Paul');
  assert.equal(hit('food-veg', 'courgette'), 'Zucchini');
  assert.equal(hit('food-fruit', 'cherries'), 'Cherry');
  assert.equal(hit('food-fruit', 'figs'), 'Fig');
  assert.equal(hit('mov-horror', 'texas chainsaw massacre'), 'The Texas Chain Saw Massacre');
});

test('last names, multi-part last names, first names', () => {
  assert.equal(hit('nba-hof', 'jordan'), 'Michael Jordan');
  assert.equal(hit('nba-hof', 'abdul jabbar'), 'Kareem Abdul-Jabbar');
  assert.equal(hit('nba-lakers', 'van exel'), 'Nick Van Exel');
  assert.equal(hit('nba-lakers', 'lebron'), 'LeBron James');
  assert.equal(hit('mov-directors', 'del toro'), 'Guillermo del Toro');
  assert.equal(hit('nba-allstar', 'jackson'), 'Jaren Jackson Jr');
});

test('a shared last name goes to the best-known player; a shared first name asks', () => {
  assert.equal(hit('nba-hof', 'johnson'), 'Magic Johnson');
  assert.equal(hit('nba-allstar', 'kevin'), 'ambiguous');
});

test('does not accept a different real thing', () => {
  assert.equal(hit('mov-animated', 'toy story 4'), 'miss');
  assert.notEqual(hit('geo-countries', 'mars'), 'Mali');
  assert.equal(hit('geo-countries', 'iran'), 'Iran');
  assert.equal(hit('geo-countries', 'iraq'), 'Iraq');
  assert.equal(hit('geo-countries', 'niger'), 'Niger');
  assert.equal(hit('geo-countries', 'nigeria'), 'Nigeria');
  assert.equal(hit('geo-countries', 'austria'), 'Austria');
  assert.equal(hit('geo-countries', 'slovakia'), 'Slovakia');
  assert.equal(hit('food-fruit', 'keyboard'), 'miss');
  assert.equal(hit('food-fruit', '   '), 'empty');
  assert.equal(hit('food-fruit', '!!!'), 'empty');
});

test('every listed answer and alias in every category finds its own entry', () => {
  for (const c of Object.values(cats)) {
    const m = new Matcher(c);
    for (const [name, , aliases = []] of c.answers) for (const label of [name, ...aliases]) {
      const r = m.find(label);
      assert.equal(r.status, 'hit', `${c.id}: ${label}`);
      assert.equal(r.entry.name, name, `${c.id}: ${label}`);
    }
  }
});

test('matching the largest category is quick enough to type against', () => {
  const m = new Matcher(cats['brand-tech']);
  const t = performance.now();
  for (let i = 0; i < 20; i++) m.find('supercalifragilistic');
  assert.ok((performance.now() - t) / 20 < 15);
});
