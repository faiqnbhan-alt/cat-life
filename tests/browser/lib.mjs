import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
export const URL_ = process.env.GAME_URL ?? 'http://127.0.0.1:5180/?debug';
mkdirSync('test-output', { recursive: true });
/** Opens the game in the installed Chrome, with the real graphics card. */
export async function open({ width = 1440, height = 810, mobile = false, quality, settings = {}, args = [] } = {}) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--autoplay-policy=no-user-gesture-required', ...args] });
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: mobile, isMobile: mobile });
  const page = await ctx.newPage(), errors = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text().slice(0, 400)}`); }); page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}\n${(e.stack ?? '').slice(0, 600)}`));
  const s = { ...(quality ? { quality } : {}), ...settings }; await page.addInitScript(() => localStorage.setItem('cat-life.taught', '1'));
  if (Object.keys(s).length) await page.addInitScript((v) => { if (!localStorage.getItem('cat-life.settings')) localStorage.setItem('cat-life.settings', JSON.stringify(v)); }, s);
  const t0 = Date.now(); await page.goto(URL_); await page.waitForFunction(() => window.__cat?.useGame.getState().ready, null, { timeout: 90000 });
  return { browser, ctx, page, errors, loadMs: Date.now() - t0, shot: (n) => page.screenshot({ path: `test-output/${n}.png` }), ev: (f, a) => page.evaluate(f, a) };
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function startGame(g, cat = 'Bella') { await g.page.getByRole('button', { name: 'New game' }).click(); await g.page.getByRole('button', { name: new RegExp(`^${cat}`) }).first().click(); await g.page.getByRole('button', { name: `Start as ${cat}` }).click(); await g.page.waitForFunction(() => window.__cat.useGame.getState().screen === 'playing'); }
