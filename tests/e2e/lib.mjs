import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { serve } from '../../tools/serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
export const PHONE = { width: 375, height: 667 };
export const DESK = { width: 1280, height: 800 };
export const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

export async function start() {
  const [{ server, url }, browser] = await Promise.all([serve(), chromium.launch()]);
  const errors = [];
  const contexts = [];
  return {
    url, errors, server,
    async page(viewport = PHONE, opts = {}) {
      const phone = viewport.width < 700;
      const ctx = await browser.newContext({ viewport, isMobile: phone, hasTouch: phone, serviceWorkers: 'block', ...opts });
      contexts.push(ctx);
      const p = await ctx.newPage();
      p.on('pageerror', (e) => errors.push(e.stack));
      p.on('console', (m) => { if (m.type() === 'error' && !/inline style|Failed to load resource/.test(m.text())) errors.push(m.text()); });
      p.setDefaultTimeout(8000);
      return p;
    },
    async close() { await browser.close(); server.close(); server.closeAllConnections?.(); },
  };
}
export function ok(cond, msg) { if (!cond) throw new Error(msg); }
export const same = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`);
export const save = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('breakroom.save')));
export const hide = (p, hidden) => p.evaluate((h) => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
export async function begin(p, url, id, button) {
  await p.goto(`${url}#/g/${id}`);
  await p.getByRole('button', { name: button, exact: true }).click();
  await p.waitForSelector(`.play-${id}`);
}
export async function noOverflow(p, where) {
  const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(over <= 0, `${where} is ${over}px too wide`);
}
