import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stamped, current, listFiles } from '../../tools/stamp.mjs';

test('the offline file list matches what ships (fix with: npm run stamp)', () => assert.ok(stamped() === current(), 'sw.js is stale'));

test('no absolute paths or outside hosts in shipped files', () => {
  for (const f of listFiles().filter((f) => /\.(html|css|js|webmanifest)$/.test(f))) {
    const s = readFileSync(f, 'utf8').replaceAll('http://www.w3.org/2000/svg', '');
    assert.ok(!/https?:\/\//.test(s), `${f} mentions an outside address`);
    assert.ok(!/(?:src|href)="\/|url\(["']?\/|from ["']\/|import\(["']\/|fetch\(["']\//.test(s), `${f} has an absolute path`);
  }
});
