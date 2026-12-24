// Pause and resume, boss key, challenge links, save files, settings, stats.
import { start, PHONE, DESK, SHOTS, ok, same, begin, hide, save, noOverflow } from './lib.mjs';
import { players } from './players.mjs';
import { readFileSync } from 'node:fs';

const seen = (loc, msg, state = 'visible') => loc.waitFor({ state, timeout: 4000 }).catch(() => { throw new Error(msg); });
const quiet = { keys: true, shot: async () => {} };
const cases = {
  async 'hiding the tab pauses, saves and resumes after a reload'(t) {
    const p = await t.page();
    await begin(p, t.url, 'closest', "Play today's daily");
    await p.waitForTimeout(1200);
    await p.locator('.cc-pad').getByText('7', { exact: true }).click();
    const q = await p.textContent('.cc-q');
    await hide(p, true);
    const left = (await save(p)).saves['closest:daily'].state.left;
    ok(left < 19.5 && left > 14, `clock should be saved, got ${left}`);
    await p.waitForTimeout(700);
    await hide(p, false);
    await seen(p.getByRole('dialog', { name: 'Paused' }), 'should stay paused until resumed');
    await p.reload();
    await p.getByRole('button', { name: "Resume today's daily" }).click();
    await seen(p.getByText('Welcome back'), 'should greet a returning round');
    await p.getByRole('button', { name: 'Resume', exact: true }).click();
    same(await p.textContent('.cc-q'), q, 'same question');
    ok((await p.textContent('.cc-out b')) === '7', 'typed digits should survive');
    ok(+(await p.textContent('.secs')) <= Math.ceil(left), 'the clock must not refill');
  },
  async 'every game can be left mid-round and picked up'(t) {
    await Promise.all(['deepcut', 'higherlower', 'timeline', 'stacker', 'merge'].map(async (id) => {
      const p = await t.page();
      await begin(p, t.url, id, 'Practice');
      await p.waitForTimeout(500);
      if (id === 'merge') for (const k of ['ArrowLeft', 'ArrowDown', 'ArrowRight']) await p.keyboard.press(k);
      if (id === 'stacker') { await p.keyboard.press('Space'); await p.waitForTimeout(900); }
      await p.getByRole('button', { name: 'Pause' }).click();
      const before = (await save(p)).saves[`${id}:practice`];
      await p.getByRole('button', { name: 'Leave and finish later' }).click();
      await p.waitForSelector('.machine');
      await p.goto(`${t.url}#/g/${id}`);
      await p.getByRole('button', { name: 'Resume practice' }).click();
      await p.getByRole('button', { name: 'Resume', exact: true }).click();
      await p.keyboard.press('p');
      const after = (await save(p)).saves[`${id}:practice`];
      same(after.seed, before.seed, `${id} seed`);
      const strip = (s) => { const { left, since, ...rest } = s.state; return rest; };
      same(strip(after), strip(before), `${id} state`);
      ok(after.state.left <= before.state.left, `${id} clock must not refill`);
    }));
  },
  async 'two open tabs do not undo each other'(t) {
    const a = await t.page();
    await a.goto(t.url);
    await a.waitForSelector('.machine');
    const b = await a.context().newPage();
    await begin(b, t.url, 'higherlower', 'Practice');
    await players.higherlower(b, quiet);
    await hide(a, true);
    same((await save(a)).games.higherlower.plays, 1, 'the round from the other tab');
  },
  async 'boss key swaps to a spreadsheet and back'(t) {
    const p = await t.page();
    await begin(p, t.url, 'merge', 'Practice');
    await p.getByRole('button', { name: /Boss key/ }).click();
    await seen(p.locator('#boss'), 'the sheet should open');
    ok(await p.evaluate(() => [[20, 20], [187, 330], [360, 650]].every(([x, y]) => document.elementFromPoint(x, y).closest('#boss'))), 'the sheet should cover the game');
    ok(!/break room/i.test(await p.title()), 'the tab title should change too');
    ok(!/break room|merge/i.test(await p.locator('#boss').innerText()), 'nothing on the sheet should give it away');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/boss.png` });
    await p.touchscreen.tap(150, 300);
    await seen(p.locator('#boss'), 'one tap should return', 'hidden');
    await seen(p.getByRole('dialog', { name: 'Paused' }), 'the round should be paused');
    await p.keyboard.press('Escape');
    await seen(p.locator('#boss'), 'Escape should work as well');
    await p.keyboard.press('Escape');
    await seen(p.locator('#boss'), 'and return', 'hidden');
  },
  async 'a challenge link deals the same round and names a winner'(t) {
    const a = await t.page(DESK, { permissions: ['clipboard-read', 'clipboard-write'] });
    await begin(a, t.url, 'higherlower', 'Practice');
    const first = await a.locator('.hl-card h2').allTextContents();
    await players.higherlower(a, quiet);
    await a.getByRole('button', { name: 'Challenge' }).click();
    await a.getByText('Copied').waitFor();
    const text = await a.evaluate(() => navigator.clipboard.readText());
    const link = text.split('\n').at(-1);
    ok(link.startsWith(`${t.url}#/c/higherlower/`), `odd link ${link}`);
    await a.getByRole('button', { name: 'Share' }).click();
    await a.waitForTimeout(150);
    const shared = await a.evaluate(() => navigator.clipboard.readText());
    ok(!first.some((n) => shared.includes(n)), 'share text must not name answers');
    ok(/🟦/.test(shared), 'share text should carry the emoji row');
    const b = await t.page();
    await b.goto(link);
    ok(/6 in a row/.test(await b.textContent('.ticket')), 'the score to beat should show');
    if (SHOTS) await b.screenshot({ path: `${SHOTS}/challenge.png` });
    await b.getByRole('button', { name: 'Accept the challenge' }).click();
    await b.waitForSelector('.hl-card');
    same(await b.locator('.hl-card h2').allTextContents(), first, 'both players should get the same round');
    await players.higherlower(b, quiet);
    ok(/Dead heat/.test(await b.textContent('.verdict')), 'equal scores should tie');
    if (SHOTS) await b.screenshot({ path: `${SHOTS}/duel.png` });
    await b.goto(`${t.url}#/c/higherlower/xx%20/zz!/1`);
    await b.waitForSelector('.machine');
    await seen(b.getByText('incomplete'), 'a broken link should say so');
  },
  async 'export, erase and import bring everything back'(t) {
    const p = await t.page(DESK);
    await begin(p, t.url, 'higherlower', "Play today's daily");
    await players.higherlower(p, quiet);
    const before = await save(p);
    await p.goto(`${t.url}#/stats`);
    await p.waitForSelector('h1');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/stats.png`, fullPage: true });
    await noOverflow(p, 'stats');
    await p.goto(`${t.url}#/settings`);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /Export/ }).click()]);
    const file = await dl.path();
    same(JSON.parse(readFileSync(file, 'utf8')).xp, before.xp, 'exported xp');
    const q = await t.page(PHONE);
    await q.goto(`${t.url}#/settings`);
    await q.setInputFiles('input[type=file]', { name: 'junk.json', mimeType: 'application/json', buffer: Buffer.from('{"nope":1}') });
    await q.getByText(/not a Break Room save/).first().waitFor();
    q.on('dialog', (d) => d.accept());
    await q.setInputFiles('input[type=file]', file);
    await q.waitForFunction((xp) => JSON.parse(localStorage.getItem('breakroom.save'))?.xp === xp, before.xp);
    same((await save(q)).games, before.games, 'imported games');
    if (SHOTS) await q.screenshot({ path: `${SHOTS}/settings.png`, fullPage: true });
  },
  async 'sound starts off, Random opens a game, and all screens fit a small phone'(t) {
    const p = await t.page({ width: 320, height: 568 });
    await p.goto(t.url);
    await p.waitForSelector('.machine');
    const st = await save(p);
    ok(!st?.settings.sound, 'sound should be off');
    await noOverflow(p, 'home');
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/home-320.png` });
    for (const s of ['stats', 'badges', 'settings', 'g/deepcut', 'g/stacker']) { await p.goto(`${t.url}#/${s}`); await p.waitForSelector('h1'); await noOverflow(p, s); }
    for (const id of ['closest', 'higherlower', 'timeline', 'merge']) { await begin(p, t.url, id, 'Practice'); await noOverflow(p, id); if (SHOTS) await p.screenshot({ path: `${SHOTS}/320-${id}.png` }); }
    await p.goto(t.url);
    await p.getByRole('button', { name: /Random/ }).click();
    await p.waitForSelector('.intro');
  },
  async 'reduced motion stops the decoration and games still finish'(t) {
    const p = await t.page(PHONE, { reducedMotion: 'reduce' });
    await p.goto(t.url);
    await p.waitForSelector('.machine');
    const moving = await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().duration > 50).length);
    same(moving, 0, 'running animations');
    await begin(p, t.url, 'stacker', 'Practice');
    await players.stacker(p, quiet);
    await p.waitForSelector('.result');
  },
};

export default async function systems(names) {
  const t = await start();
  const failed = [];
  try {
    await Promise.all(names.map(async (n) => { try { await cases[n](t); } catch (e) { failed.push(`${n}\n    ${e.message}`); } }));
    if (t.errors.length) failed.push(`console errors: ${t.errors.join('\n')}`);
    if (failed.length) throw new Error(failed.join('\n  '));
  } finally { await t.close(); }
}
export const names = Object.keys(cases);
