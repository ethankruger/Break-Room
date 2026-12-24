#!/usr/bin/env node
// Browser tests. Parts run side by side, two at a time by default.
// SHOTS=dir saves screenshots. Pass a word to run only the matching parts.
import play from './play.mjs';
import systems, { names } from './systems.mjs';
import offline from './offline.mjs';

const parts = {
  'play on a phone, word games': () => play('phone', ['deepcut', 'closest', 'timeline']),
  'play on a phone, action games': () => play('phone', ['higherlower', 'stacker', 'merge']),
  'play on a desktop, word games': () => play('desk', ['deepcut', 'closest', 'timeline']),
  'play on a desktop, action games': () => play('desk', ['higherlower', 'stacker', 'merge']),
  'systems, part 1': () => systems(names.slice(0, 3)),
  'systems, part 2': () => systems(names.slice(3)),
  offline,
};
const only = process.argv[2];
const queue = Object.entries(parts).filter(([n]) => !only || n.includes(only));
let bad = 0;
await Promise.all(Array.from({ length: +process.env.WORKERS || 2 }, async () => {
  for (let job; (job = queue.shift());) {
    const [name, run] = job;
    const t0 = Date.now();
    try { await run(); console.log(`ok    ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`); } catch (e) { bad++; console.log(`FAIL  ${name}\n  ${e.message}`); }
  }
}));
process.exit(bad ? 1 : 0);
