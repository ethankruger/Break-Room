#!/usr/bin/env node
// Checks every content file. Exit code 1 on any error.
// Run on another folder with: node tools/validate.mjs path/to/data
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalize } from '../js/core/match.js';

export const MIN = { categories: 40, answers: 60, closest: 150, higherlower: 200, timeline: 200, decks: 5 };
const TOPICS = ['nba', 'movies', 'music', 'food', 'gym', 'geo', 'brands'];
const squash = (s) => normalize(s).replace(/ /g, '');
const isDate = (s) => typeof s === 'string' && /^\d{4}(-\d{2}){0,2}$/.test(s);
const text = (s) => typeof s === 'string' && s.trim() === s && s.length > 0;

export function validateCategory(c, topic, seenIds = new Set()) {
  const errs = [];
  const at = `deepcut/${topic}/${c.id ?? '?'}`;
  for (const f of ['id', 'prompt']) if (!text(c[f])) errs.push(`${at}: missing ${f}`);
  if (seenIds.has(c.id)) errs.push(`${at}: duplicate category id`);
  seenIds.add(c.id);
  if (c.asOf !== undefined && !isDate(c.asOf)) errs.push(`${at}: bad asOf date "${c.asOf}"`);
  if (!Array.isArray(c.answers)) return [...errs, `${at}: missing answers`];
  if (c.answers.length < MIN.answers) errs.push(`${at}: only ${c.answers.length} answers, needs ${MIN.answers}`);

  const names = new Map();
  const tiers = new Set();
  for (const a of c.answers) {
    if (!Array.isArray(a) || !text(a[0])) { errs.push(`${at}: answer without a name: ${JSON.stringify(a)}`); continue; }
    if (!Number.isInteger(a[1]) || a[1] < 1 || a[1] > 5) errs.push(`${at}: "${a[0]}" has tier ${a[1]}, must be 1 to 5`);
    tiers.add(a[1]);
    const k = squash(a[0]);
    if (!k) errs.push(`${at}: "${a[0]}" is empty once normalised`);
    if (names.has(k)) errs.push(`${at}: duplicate answer "${a[0]}" and "${names.get(k)}"`);
    names.set(k, a[0]);
  }
  for (let t = 1; t <= 5; t++) if (!tiers.has(t)) errs.push(`${at}: no tier ${t} answers`);

  const aliases = new Map();
  for (const a of c.answers) {
    if (a[2] === undefined) continue;
    if (!Array.isArray(a[2]) || !a[2].length) { errs.push(`${at}: "${a[0]}" has a bad alias list`); continue; }
    for (const al of a[2]) {
      const k = text(al) ? squash(al) : '';
      if (!k) { errs.push(`${at}: "${a[0]}" has an empty alias`); continue; }
      if (k === squash(a[0])) errs.push(`${at}: alias "${al}" just repeats "${a[0]}"`);
      else if (names.has(k)) errs.push(`${at}: alias "${al}" of "${a[0]}" is already the answer "${names.get(k)}"`);
      if (aliases.has(k)) errs.push(`${at}: alias "${al}" used by "${a[0]}" and "${aliases.get(k)}"`);
      aliases.set(k, a[0]);
    }
  }
  return errs;
}

export function validateClosest(d) {
  const errs = [];
  const seen = new Set();
  if (!Array.isArray(d?.questions)) return ['closest: missing questions'];
  if (d.questions.length < MIN.closest) errs.push(`closest: only ${d.questions.length} questions, needs ${MIN.closest}`);
  for (const q of d.questions) {
    const at = `closest "${q.q ?? '?'}"`;
    if (!text(q.q)) errs.push(`${at}: missing q`);
    if (!(Number.isFinite(q.a) && q.a > 0)) errs.push(`${at}: answer must be a number above 0`);
    if (typeof q.unit !== 'string') errs.push(`${at}: missing unit`);
    if (!text(q.note)) errs.push(`${at}: missing note`);
    if (q.asOf !== undefined && !isDate(q.asOf)) errs.push(`${at}: bad asOf`);
    const k = squash(q.q ?? '');
    if (seen.has(k)) errs.push(`${at}: duplicate question`);
    seen.add(k);
  }
  return errs;
}

export function validateHigherLower(d) {
  const errs = [];
  const ids = new Set();
  let total = 0;
  if (!Array.isArray(d?.decks)) return ['higherlower: missing decks'];
  if (d.decks.length < MIN.decks) errs.push(`higherlower: only ${d.decks.length} decks`);
  for (const k of d.decks) {
    const at = `higherlower/${k.id ?? '?'}`;
    for (const f of ['id', 'label', 'ask', 'higher', 'lower']) if (!text(k[f])) errs.push(`${at}: missing ${f}`);
    if (typeof k.unit !== 'string') errs.push(`${at}: missing unit`);
    if (ids.has(k.id)) errs.push(`${at}: duplicate deck id`);
    ids.add(k.id);
    if (k.asOf !== undefined && !isDate(k.asOf)) errs.push(`${at}: bad asOf`);
    const seen = new Set();
    for (const it of k.items ?? []) {
      if (!Array.isArray(it) || !text(it[0]) || !Number.isFinite(it[1])) { errs.push(`${at}: bad item ${JSON.stringify(it)}`); continue; }
      const n = squash(it[0]);
      if (seen.has(n)) errs.push(`${at}: duplicate item "${it[0]}"`);
      seen.add(n);
    }
    if (seen.size < 12) errs.push(`${at}: only ${seen.size} items, needs 12`);
    total += seen.size;
  }
  if (total < MIN.higherlower) errs.push(`higherlower: only ${total} items, needs ${MIN.higherlower}`);
  return errs;
}

export function validateTimeline(d) {
  const errs = [];
  const seen = new Set();
  if (!Array.isArray(d?.events)) return ['timeline: missing events'];
  if (d.events.length < MIN.timeline) errs.push(`timeline: only ${d.events.length} events, needs ${MIN.timeline}`);
  for (const e of d.events) {
    const at = `timeline "${e?.[0] ?? '?'}"`;
    if (!Array.isArray(e) || !text(e[0])) { errs.push(`${at}: missing text`); continue; }
    if (!Number.isInteger(e[1]) || e[1] < -4000 || e[1] > 2026) errs.push(`${at}: bad year ${e[1]}`);
    if (/\b1\d{3}\b|\b20\d{2}\b/.test(e[0])) errs.push(`${at}: gives a year away`);
    const k = squash(e[0]);
    if (seen.has(k)) errs.push(`${at}: duplicate event`);
    seen.add(k);
  }
  return errs;
}

export function validateAll(dir) {
  const errs = [];
  const stats = {};
  const load = (f) => {
    try { return JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch (e) { errs.push(`${f}: ${e.message}`); return null; }
  };
  const ids = new Set();
  let cats = 0, answers = 0;
  for (const f of readdirSync(join(dir, 'deepcut')).filter((f) => f.endsWith('.json'))) {
    const d = load(`deepcut/${f}`);
    if (!d) continue;
    if (!TOPICS.includes(d.topic) || f !== `${d.topic}.json`) errs.push(`deepcut/${f}: topic "${d.topic}" does not match the file`);
    if (!text(d.label)) errs.push(`deepcut/${f}: missing label`);
    for (const c of d.categories ?? []) {
      cats++;
      answers += c.answers?.length ?? 0;
      errs.push(...validateCategory(c, d.topic, ids));
    }
  }
  for (const t of TOPICS) if (!existsSync(join(dir, 'deepcut', `${t}.json`))) errs.push(`deepcut/${t}.json is missing`);
  if (cats < MIN.categories) errs.push(`deepcut: only ${cats} categories, needs ${MIN.categories}`);
  Object.assign(stats, { categories: cats, answers });
  for (const [f, fn, count] of [
    ['closest.json', validateClosest, (d) => d.questions?.length],
    ['higherlower.json', validateHigherLower, (d) => d.decks?.reduce((n, k) => n + k.items.length, 0)],
    ['timeline.json', validateTimeline, (d) => d.events?.length],
  ]) {
    const d = load(f);
    if (!d) continue;
    errs.push(...fn(d));
    stats[f.replace('.json', '')] = count(d);
  }
  return { errs, stats };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '../data'));
  const { errs, stats } = validateAll(dir);
  console.log(Object.entries(stats).map(([k, v]) => `${k}: ${v}`).join(', '));
  if (errs.length) {
    console.error(errs.map((e) => `  x ${e}`).join('\n'));
    console.error(`${errs.length} problem${errs.length > 1 ? 's' : ''} found.`);
    process.exit(1);
  }
  console.log('All content checks passed.');
}
