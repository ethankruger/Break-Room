// Plays each game to its real end through the interface.
import { ok } from './lib.mjs';
const data = (p, f) => p.evaluate(async (f) => (await fetch(`data/${f}`)).json(), f);

export const players = {
  async deepcut(p, { keys, shot }) {
    const cats = [];
    for (const t of ['nba', 'movies', 'music', 'food', 'gym', 'geo', 'brands']) cats.push(...(await data(p, `deepcut/${t}.json`)).categories);
    for (let i = 0; i < 7; i++) {
      const prompt = await p.textContent('.dc-prompt');
      const list = cats.find((c) => c.prompt === prompt).answers;
      if (i === 1) {
        await p.fill('.dc-input', 'zzzzqq');
        await p.keyboard.press('Enter');
        ok(/not on our list/.test(await p.textContent('.dc-note')), 'a wrong answer should be refused');
      }
      if (i === 2) await p.getByRole('button', { name: 'Skip' }).click();
      else {
        await p.fill('.dc-input', list.filter((a) => a[1] === 1 + (i % 5))[0][0].toLowerCase());
        await (keys ? p.keyboard.press('Enter') : p.getByRole('button', { name: 'Dive' }).click());
      }
      if (i === 4) await shot('mid');
      await (keys ? p.keyboard.press('Enter') : p.click('.dc-panel .primary'));
    }
  },
  async closest(p, { keys, shot }) {
    const { questions } = await data(p, 'closest.json');
    for (let i = 0; i < 5; i++) {
      const q = questions.find((x) => x.q === null) ?? questions[(await p.textContent('.cc-q').then((t) => questions.findIndex((x) => x.q === t)))];
      const guess = String(+(q.a * [1, 1.2, 2.5, 0.8, 40][i]).toFixed(1));
      for (const c of guess) await (keys ? p.keyboard.press(c) : p.locator('.cc-pad').getByText(c, { exact: true }).click());
      if (i === 1) await shot('mid');
      await (keys ? p.keyboard.press('Enter') : p.getByRole('button', { name: 'Lock it in' }).click());
      await p.waitForSelector('.cc-pts');
      await (keys ? p.keyboard.press('Enter') : p.click('.cc-bottom .primary'));
    }
  },
  async higherlower(p, { keys, shot }) {
    const { decks } = await data(p, 'higherlower.json');
    for (let i = 0; i < 7; i++) {
      await p.waitForFunction((n) => !document.querySelector('.hl-keys .key').disabled && document.querySelector('.hl-count b').textContent === String(n), i);
      const deck = decks.find((d) => d.label === null) ?? decks.find((d) => d.label === '') ?? null;
      const [label, a, b] = await p.evaluate(() => [document.querySelector('.hl-topic').textContent, ...[...document.querySelectorAll('.hl-card h2')].map((x) => x.textContent)]);
      const items = (deck ?? decks.find((d) => d.label === label)).items;
      const v = (n) => items.find((x) => x[0] === n)[1];
      const up = (v(b) > v(a)) === i < 6;
      if (i === 2) await shot('mid');
      await (keys ? p.keyboard.press(up ? 'ArrowUp' : 'ArrowDown') : p.locator('.hl-keys .key').nth(up ? 0 : 1).click());
    }
    await p.waitForSelector('.result');
    ok((await p.textContent('.score')) === '6 in a row', 'six right answers should score 6');
  },
  async timeline(p, { keys, shot }) {
    const { events } = await data(p, 'timeline.json');
    const year = (t) => events.find((e) => e[0] === t)[1];
    for (let i = 0; i < 11; i++) {
      const [now, ...rows] = await p.evaluate(() => [document.querySelector('.tl-now h2').textContent, ...[...document.querySelectorAll('.tl-row span')].map((x) => x.textContent)]);
      let k = rows.findIndex((r) => year(r) > year(now));
      if (k < 0) k = rows.length;
      if (i === 5) { k = k ? 0 : 1; }
      if (i === 8) await shot('mid');
      const slot = p.locator('.tl-slot button').nth(k);
      if (keys) { await slot.focus(); await p.keyboard.press('Enter'); } else await slot.click();
    }
  },
  async stacker(p, { keys, shot }) {
    // Aim well for a while, then drop wide until the shift ends.
    const fire = keys ? () => p.keyboard.press('Space') : null;
    if (fire) await fire();
    await p.evaluate(() => new Promise((done) => {
      const pad = document.querySelector('.ds-pad');
      const g = document.querySelector('.stage').game.sim;
      const tick = () => {
        if (g.over || !pad.isConnected) return done();
        if (!g.falling) {
          const x = g.craneX() + Math.cos(g.next.phase + g.t * g.next.speed) * g.next.speed * 128 * 0.16 * 0.4 - Math.sin(g.lean) * g.top;
          const off = Math.abs(x - (g.blocks.at(-1)?.x ?? 180));
          if (g.n < 6 ? off < 5 : off > 95) pad.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true }));
        }
        requestAnimationFrame(tick);
      };
      tick();
    }));
    await shot('mid');
  },
  async merge(p, { keys, shot }) {
    const swipe = async (d) => {
      const [x, y] = { ArrowLeft: [-70, 0], ArrowRight: [70, 0], ArrowDown: [0, 70], ArrowUp: [0, -70] }[d];
      await p.mouse.move(180, 330); await p.mouse.down(); await p.mouse.move(180 + x, 330 + y, { steps: 2 }); await p.mouse.up();
    };
    const order = ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp'];
    for (let i = 0; i < 2500; i++) {
      if (i < 24 && !keys) await swipe(order[i % 4]); else await p.keyboard.press(order[i % 4]);
      if (i === 20) { const n = await p.evaluate(() => document.querySelector('.stage').game.serialize().g.undos); await p.getByRole('button', { name: /Undo/ }).click(); ok(n === 3 && await p.getByRole('button', { name: 'Undo (2)' }).count(), 'undo should count down'); }
      if (i === 60) {
        await shot('mid');
        await p.waitForTimeout(220);
        ok(await p.evaluate(() => {
          const g = document.querySelector('.stage').game.serialize().g;
          const dom = [...document.querySelectorAll('.mc-tile:not(.gone)')].map((e) => `${+e.style.getPropertyValue('--y') * 4 + +e.style.getPropertyValue('--x')}:${e.textContent}`).sort().join();
          return dom === g.cells.flatMap((c, n) => (c ? [`${n}:${c.v}`] : [])).sort().join();
        }), 'crates on screen should match the board');
      }
      if (i % 4 === 3) {
        const end = p.getByRole('button', { name: 'Finish', exact: true });
        if (await end.isVisible()) { await end.click(); break; }
        if (await p.locator('.result').count()) break;
      }
    }
  },
};
