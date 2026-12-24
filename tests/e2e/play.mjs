// Every game, start to finish. argv: phone | desk
import { start, PHONE, DESK, SHOTS, ok, begin, noOverflow, save } from './lib.mjs';
import { players } from './players.mjs';

export default async function play(size, ids) {
  const t = await start();
  const keys = size === 'desk';
  try {
    await Promise.all(ids.map(async (id) => {
      const p = await t.page(keys ? DESK : PHONE);
      const shot = async (n) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${size}-${id}-${n}.png` }); };
      try {
        await begin(p, t.url, id, keys ? 'Practice' : "Play today's daily");
        await noOverflow(p, id);
        await players[id](p, { keys, shot });
        await p.waitForSelector('.result', { timeout: 12000 });
        await noOverflow(p, `${id} result`);
        await shot('result');
        const s = await save(p);
        ok(s.games[id].plays === 1, 'the round should be recorded once');
        ok(Object.keys(s.saves).length === 0, 'the save slot should be cleared');
        if (!keys) {
          ok(Object.values(s.daily)[0][id], 'the daily should be marked done');
          await p.reload();
          await p.waitForSelector('.ticket-score');
          ok(!(await p.getByText("Play today's daily").count()), 'a daily can only be played once');
        }
      } catch (e) { e.message = `${id}: ${e.message}`; throw e; }
    }));
    ok(!t.errors.length, `console errors: ${t.errors.join('\n')}`);
  } finally { await t.close(); }
}
