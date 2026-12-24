#!/usr/bin/env node
// Writes the offline file list and a content hash into sw.js. Run after changing
// any shipped file (npm run stamp). A unit test fails if it is out of date.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
export const SHIPPED = ['index.html', 'manifest.webmanifest', 'css', 'js', 'data', 'fonts', 'icons'];

export function listFiles() {
  const out = [];
  const walk = (p) => (statSync(join(ROOT, p)).isDirectory() ? readdirSync(join(ROOT, p)).sort().forEach((f) => walk(`${p}/${f}`)) : out.push(p));
  SHIPPED.forEach(walk);
  return out.filter((f) => !/LICENSE|share\.png$/.test(f));
}
export function stamped() {
  const files = listFiles();
  const hash = createHash('sha256');
  for (const f of files) hash.update(f).update(readFileSync(join(ROOT, f)));
  const src = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  return src.replace(/\/\* stamp:start \*\/[\s\S]*?\/\* stamp:end \*\//, `/* stamp:start */\nconst VERSION = '${hash.digest('hex').slice(0, 12)}';\nconst FILES = ${JSON.stringify(files, null, 2)};\n/* stamp:end */`);
}
export const current = () => readFileSync(join(ROOT, 'sw.js'), 'utf8');
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(join(ROOT, 'sw.js'), stamped());
  console.log(`sw.js stamped with ${listFiles().length} files.`);
}
