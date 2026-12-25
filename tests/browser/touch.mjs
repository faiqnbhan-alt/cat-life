/** Touch controls on an emulated phone, driven by real touch events. */
import { open, sleep } from './lib.mjs';
const out = []; const ok = (n, v, i = '') => { out.push(!!v); console.log(v ? 'PASS' : 'FAIL', n, i); };
for (const [name, width, height] of [['portrait', 390, 844], ['landscape', 844, 390]]) {
  const g = await open({ width, height, mobile: true }); const { page: p } = g, cdp = await g.ctx.newCDPSession(p); await sleep(500); await g.shot(`m-${name}-menu`);
  ok(`${name}: starts on Low quality`, (await g.ev(() => window.__cat.useGame.getState().settings.quality)) === 'low');
  await p.getByRole('button', { name: 'New game' }).tap(); await sleep(400); await g.shot(`m-${name}-new`); await p.getByRole('button', { name: 'Start as Bella' }).tap(); await sleep(900); await g.shot(`m-${name}-play`);
  await g.ev(() => { window.__cat.world.nextEvent = 1e9; const c = window.__cat.world.cat; c.pos = { x: -2.6, y: 0, z: 4.6 }; window.__cat.cam.yaw = 0; });
  const t = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) }); const box = async (s) => { const b = await p.locator(s).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const [sx, sy] = await box('.stick'); const a = await g.ev(() => ({ ...window.__cat.world.cat.pos })); await t('touchStart', [[sx, sy, 1]]); await t('touchMove', [[sx, sy - 45, 1]]); await sleep(900); const b = await g.ev(() => ({ ...window.__cat.world.cat.pos }));
  ok(`${name}: joystick moves the cat`, Math.hypot(a.x - b.x, a.z - b.z) > 0.5, `${Math.hypot(a.x - b.x, a.z - b.z).toFixed(2)} m`);
  const y0 = await g.ev(() => window.__cat.cam.yaw); await t('touchStart', [[sx, sy - 45, 1], [width * 0.6, height * 0.42, 2]]); for (let i = 1; i <= 6; i++) { await t('touchMove', [[sx, sy - 45, 1], [width * 0.6 - i * 12, height * 0.42, 2]]); await sleep(20); } ok(`${name}: second finger turns the camera while moving`, Math.abs((await g.ev(() => window.__cat.cam.yaw)) - y0) > 0.15); await t('touchEnd', []); await sleep(300);
  ok(`${name}: letting go stops the cat`, (await g.ev(() => window.__cat.world.cat.speed)) < 0.2);
  await p.locator('.b-jump').tap(); await sleep(170); ok(`${name}: jump`, (await g.ev(() => window.__cat.world.cat.pos.y)) > 0.1); await sleep(900);
  await p.locator('.b-run').tap(); await t('touchStart', [[sx, sy, 1]]); await t('touchMove', [[sx - 40, sy, 1]]); await sleep(600); ok(`${name}: run`, (await g.ev(() => window.__cat.world.cat.speed)) > 2.2); await t('touchEnd', []); await p.locator('.b-run').tap(); await sleep(400);
  const m0 = await g.ev(() => window.__cat.audio.played.meow ?? 0); await p.locator('.b-meow').tap(); await sleep(150); ok(`${name}: meow`, (await g.ev(() => window.__cat.audio.played.meow ?? 0)) > m0);
  await g.ev(() => { const c = window.__cat.world.cat; c.action = null; c.pos = { x: -4.7, y: 0, z: 4.75 }; }); await sleep(250); await p.locator('.b-hide').tap(); await sleep(1200); ok(`${name}: hide`, await g.ev(() => !!window.__cat.world.cat.hidden)); await p.locator('.b-hide').tap(); await sleep(300);
  await g.ev(() => { const c = window.__cat.world.cat; c.pos = { x: 5.85, y: 0, z: 3.35 }; c.yaw = -1.57; c.needs.hunger = 30; }); await sleep(400); await g.shot(`m-${name}-prompt`); await p.locator('.b-act').tap(); await sleep(900); ok(`${name}: interact`, (await g.ev(() => window.__cat.world.cat.state)) === 'Eat'); 
  await p.locator('.b-swap').tap(); await sleep(200); ok(`${name}: switch cat`, (await g.ev(() => window.__cat.world.player)) === 'tom'); await p.locator('.b-more').tap(); await sleep(150); await g.shot(`m-${name}-more`);
  await p.locator('.b-pause').tap(); await sleep(300); ok(`${name}: pause`, (await g.ev(() => window.__cat.useGame.getState().screen)) === 'paused'); await g.shot(`m-${name}-pause`); await p.getByRole('button', { name: 'Achievements' }).tap(); await sleep(400); await g.shot(`m-${name}-ach`);
  ok(`${name}: nothing wider than the screen`, await g.ev(() => document.documentElement.scrollWidth <= innerWidth)); ok(`${name}: no console errors`, !g.errors.filter((e) => !/deprecated|X3595|GPU stall/.test(e)).length, g.errors.filter((e) => !/deprecated|X3595|GPU stall/.test(e))[0] ?? ''); await g.browser.close();
}
console.log(`${out.filter(Boolean).length} of ${out.length} passed`); process.exit(out.every(Boolean) ? 0 : 1);
