/** Checks for the guided start, the camera and everything added after the first release. */
import { chromium } from 'playwright-core';
import { URL_, sleep } from './lib.mjs';
let bad = 0; const ok = (n, v, i = '') => { console.log(v ? 'PASS' : 'FAIL', n, i); if (!v) bad++; };
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu', '--autoplay-policy=no-user-gesture-required'] });
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
await p.goto(URL_); await p.waitForFunction(() => window.__cat?.useGame.getState().ready, null, { timeout: 90000 });
const ev = (f, a) => p.evaluate(f, a), id = () => ev(() => window.__cat.world.tutorial?.id ?? 'over');
const wait = async (w, s) => { const t = Date.now(); while (Date.now() - t < s * 1000) { if (await id() === w) return true; await sleep(120); } return false; };
/** Walks along the paw prints with real keys, the way a new player would. */
const follow = async (max = 40) => {
  const t = Date.now(), d = new Set(), key = async (k, on) => { if (on === d.has(k)) return; if (on) { d.add(k); await p.keyboard.down(k); } else { d.delete(k); await p.keyboard.up(k); } };
  while (Date.now() - t < max * 1000) {
    const v = await ev(() => { const w = window.__cat.world, g = w.guide, c = w.cat; if (!g) return null; const e = g.spot?.catApproach ?? g.stand ?? g.at, q = g.trail[1] ?? g.trail[0] ?? e, dx = q.x - c.pos.x, dz = q.z - c.pos.z, l = Math.hypot(dx, dz) || 1, y = window.__cat.cam.yaw, s = Math.sin(y), k = Math.cos(y); return { d: Math.hypot(e.x - c.pos.x, e.z - c.pos.z), y: (-s * dx - k * dz) / l, x: (k * dx - s * dz) / l }; });
    if (!v || v.d < 0.38) break; await key('w', v.y > 0.38); await key('s', v.y < -0.38); await key('d', v.x > 0.38); await key('a', v.x < -0.38); await sleep(45);
  }
  for (const k of [...d]) await key(k, false);
};
const press = async (re) => { for (let i = 0; i < 8; i++) { const t = await p.locator('.prompt-main').innerText({ timeout: 400 }).catch(() => ''); if (re.test(t)) { await p.keyboard.press('e'); return true; } await p.keyboard.press('q'); await sleep(170); } return false; };

await p.getByRole('button', { name: 'How to play' }).click(); ok('How to play lists the controls', (await p.locator('.keys kbd').count()) >= 15); await p.getByRole('button', { name: 'Back' }).click();
await p.getByRole('button', { name: 'New game' }).click(); ok('a first game offers the tutorial', await p.getByLabel('Show me how to play').isChecked()); await p.getByRole('button', { name: 'Start as Bella' }).click(); await sleep(700);
ok('tutorial starts with looking around', await id() === 'look'); ok('the screen starts simple', !(await p.locator('.missions').count()) && !(await p.locator('.needs').count()));
await p.mouse.click(640, 360); for (let i = 0; i < 25; i++) { await p.mouse.move(450 + i * 20, 360); await sleep(16); } ok('looking', await wait('walk', 4));
await p.keyboard.down('w'); await sleep(2200); await p.keyboard.up('w'); ok('walking', await wait('jump', 4)); await p.keyboard.press('Space'); ok('jumping', await wait('hello', 4));
await sleep(1500); await follow(); await press(/Dhilah/); ok('saying hello', await wait('knock', 14)); await follow(); await sleep(200); let hit = false; for (let i = 0; i < 4 && !hit; i++) { await press(/^E?\s*Knock/); hit = await wait('watch', 5); } ok('knocking', hit); ok('Juwan cleans up', await wait('eat', 55));
await follow(50); await press(/Eat/); ok('eating', await wait('hide', 16)); await follow(); await p.keyboard.press('c'); ok('hiding', await wait('done', 14)); ok('tutorial ends', await wait('over', 14)); ok('the whole screen is there afterwards', (await p.locator('.missions').count()) === 1 && (await p.locator('.needs').count()) === 1);
await p.keyboard.press('w'); await sleep(300); await ev(() => { window.__cat.cam.yaw += 2; window.__cat.cam.idle = 0; }); await p.keyboard.press('r'); await sleep(900); ok('R puts the camera behind the cat', await ev(() => { const { world: w, cam } = window.__cat, a = w.cat.yaw + Math.PI - cam.yaw; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.15; }));
await ev(() => { const w = window.__cat.world; for (const n in w.cat.needs) w.cat.needs[n] = 90; w.cat.needs.thirst = 40; w.guide = null; }); await sleep(300); await p.keyboard.press('v'); await sleep(700); ok('V lays paw prints to water', await ev(() => { const g = window.__cat.world.guide; return g?.spot?.kind === 'water' && g.trail.length > 0; })); await p.keyboard.press('v'); await sleep(200); ok('V again takes them away', await ev(() => !window.__cat.world.guide));
await p.keyboard.press('m'); await sleep(200); ok('M unfolds the missions', (await p.locator('.missions li').count()) === 5); await p.keyboard.press('m'); await sleep(200); ok('one goal at a time otherwise', (await p.locator('.missions li').count()) === 1);
await p.reload(); await p.waitForFunction(() => window.__cat?.useGame.getState().ready, null, { timeout: 90000 }); await p.getByRole('button', { name: 'New game' }).click(); ok('a second game does not insist on it', !(await p.getByLabel('Show me how to play').isChecked()));
ok('no console errors', !errors.length, errors.slice(0, 2).join(' | ')); await browser.close(); console.log(`${bad ? `${bad} failed` : 'all passed'}`); process.exit(bad ? 1 : 0);
