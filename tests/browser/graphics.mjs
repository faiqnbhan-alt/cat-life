/** The picture itself: no black frames, no browser warnings, on every quality level.
 *  A single bad pixel can turn the whole picture black once the glow spreads it, so this looks
 *  from places and hours where the light is low and surfaces are seen edge-on.
 *  PART=views or PART=changes runs half of it. */
import { open, sleep, startGame } from './lib.mjs';
let bad = 0; const ok = (n, v, i = '') => { console.log(v ? 'PASS' : 'FAIL', n, i); if (!v) bad++; };
const KNOWN = /THREE\.Clock|deprecated parameters|X3595/, part = process.env.PART ?? 'all';
const VIEWS = [['garden at sunset', 18.5, [-3.4, 1.15, 6.9, 2.6, 0.55, 12.2, 60]], ['window at sunset', 18, [-1.3, 1.15, 0.2, -5, 0.9, 5.4, 62]], ['living room in the morning', 8, [-1.5, 1.35, 5.2, -5.2, 0.55, 1.3, 58]], ['pond at noon', 12, [0.9, 0.62, 12.1, 2.3, 0.05, 10.95, 46]], ['living room at night', 21, [-1.5, 1.35, 5.2, -5.2, 0.55, 1.3, 58]], ['garden at night', 23, [-3.4, 1.15, 6.9, 2.6, 0.55, 12.2, 60]]];
/** Average brightness (0 to 255) and how much the picture varies. */
const measure = async (page, png) => page.evaluate(async (b64) => { const i = new Image(); i.src = `data:image/png;base64,${b64}`; await i.decode(); const c = document.createElement('canvas'); c.width = 96; c.height = 54; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 96, 54); const d = x.getImageData(0, 0, 96, 54).data; let s = 0, q = 0; for (let k = 0; k < d.length; k += 4) { const l = d[k] * 0.21 + d[k + 1] * 0.72 + d[k + 2] * 0.07; s += l; q += l * l; } const n = d.length / 4; return { mean: s / n, spread: Math.sqrt(Math.max(0, q / n - (s / n) ** 2)) }; }, png.toString('base64'));
const bare = 'body * {visibility:hidden} .stage, .stage * {visibility:visible !important}', seen = (m) => m.mean > 8 && m.spread > 5, say = (m) => `${m.mean.toFixed(0)} ± ${m.spread.toFixed(0)}`;
const look = async (g, hour, free) => { await g.ev(([h, f]) => { const { world: w, cam, useGame } = window.__cat; useGame.setState({ screen: 'paused' }); w.minutes = h * 60; cam.free = f; }, [hour, free]); await sleep(450); return measure(g.page, await g.page.screenshot()); };

async function views(quality) {
  const g = await open({ quality, width: 960, height: 540 }); await startGame(g); await g.page.addStyleTag({ content: bare });
  for (const [name, hour, free] of VIEWS) { const m = await look(g, hour, free); ok(`${quality}: ${name} is drawn`, seen(m), say(m)); }
  const e = [...new Set(g.errors)].filter((x) => !KNOWN.test(x)); ok(`${quality}: no browser warnings`, !e.length, e.slice(0, 3).join(' | ')); await g.browser.close();
}
async function changes() {
  const g = await open({ quality: 'high', width: 960, height: 540 }); await startGame(g); await g.page.addStyleTag({ content: bare });
  // This check has to be able to fail: cover the picture in black and see that it notices.
  const tag = await g.page.addStyleTag({ content: '.stage canvas {filter: brightness(0)}' }); ok('a black picture would be noticed', !seen(await look(g, 12, VIEWS[2][2]))); await tag.evaluate((n) => n.remove());
  for (const q of ['low', 'ultra', 'medium', 'high']) { await g.ev((q) => window.__cat.useGame.getState().setSettings({ quality: q }), q); await sleep(900); const m = await look(g, 17.5, VIEWS[2][2]); ok(`changing to ${q} while playing`, seen(m), say(m)); }
  await g.ev(() => { const { world: w, cam, useGame } = window.__cat, c = w.cat; cam.free = null; w.minutes = 1020; c.action = null; c.pos = { x: -3.6, y: 0, z: 3.6 }; useGame.setState({ screen: 'photo' }); }); await sleep(1600); let m = await measure(g.page, await g.page.screenshot()); ok('photo mode with a soft background', seen(m), say(m));
  await g.ev(() => window.__cat.useGame.setState({ screen: 'paused' })); await sleep(600); m = await measure(g.page, await g.page.screenshot()); ok('back from photo mode', seen(m), say(m));
  const e = [...new Set(g.errors)].filter((x) => !KNOWN.test(x)); ok('no browser warnings', !e.length, e.slice(0, 3).join(' | ')); await g.browser.close();
}
if (part !== 'changes') await Promise.all(['low', 'medium', 'high', 'ultra'].map(views)); if (part !== 'views') await changes();
process.exit(bad ? 1 : 0);
