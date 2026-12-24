// Load once, take the network and the server away, then use everything.
import { start, ok, PHONE } from './lib.mjs';

export default async function offline() {
  const t = await start();
  try {
    const p = await t.page(PHONE, { serviceWorkers: 'allow' });
    await p.goto(t.url);
    await p.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      if (reg.active.state !== 'activated') await new Promise((r) => reg.active.addEventListener('statechange', r));
    });
    t.server.close();
    t.server.closeAllConnections();
    await p.context().setOffline(true);
    await p.reload();
    await p.waitForSelector('.machine');
    for (const id of ['deepcut', 'closest', 'higherlower', 'timeline', 'stacker', 'merge']) {
      await p.goto(`${t.url}#/g/${id}`);
      await p.getByRole('button', { name: 'Practice', exact: true }).click();
      await p.waitForSelector(`.stage-${id} > *`);
    }
    for (const s of ['stats', 'badges', 'settings']) { await p.goto(`${t.url}#/${s}`); await p.waitForSelector('h1'); ok(!/Not loaded/.test(await p.textContent('h1')), `${s} should load offline`); }
    ok(await p.evaluate(async () => { await document.fonts.ready; return document.fonts.check('20px Bagel'); }), 'fonts should work offline');
    await p.goto(`${t.url}?x=1#/`);
    await p.waitForSelector('.machine');
    ok(!t.errors.length, t.errors.join('\n'));
  } finally { await t.close(); }
}
