/** Frame rate on every preset, measured on the production build while playing. GPU=integrated uses the low-power chip. */
import { open, sleep, startGame } from './lib.mjs';
const igpu = process.env.GPU === 'integrated', mobile = process.env.PHONE === '1', cpu = Number(process.env.CPU ?? 1);
for (const q of (process.env.PRESETS ?? 'low,medium,high,ultra').split(',')) {
  const g = await open({ quality: q, width: mobile ? 844 : 1920, height: mobile ? 390 : 1080, mobile, args: ['--disable-frame-rate-limit', '--disable-gpu-vsync', ...(igpu ? ['--force_low_power_gpu'] : [])] }); if (cpu > 1) { const c = await g.ctx.newCDPSession(g.page); await c.send('Emulation.setCPUThrottlingRate', { rate: cpu }); }
  await startGame(g); await g.ev(() => { window.__cat.cam.pitch = 0.25; const w = window.__cat.world; w.cat.pos = { x: -2.6, y: 0, z: 4.4 }; });
  const gpu = await g.ev(() => { const gl = document.querySelector('canvas').getContext('webgl2'), e = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(e.UNMASKED_RENDERER_WEBGL).match(/(GeForce[^(,]*|Radeon[^(,]*)/)?.[0]?.trim(); });
  const run = async (x, z, yaw) => { await g.ev(([x, z, yaw]) => { const { world: w, cam } = window.__cat; w.cat.action = null; w.cat.pos = { x, y: 0, z }; cam.yaw = yaw; }, [x, z, yaw]); await sleep(900); return g.ev(() => new Promise((ok) => { const t = []; let last = performance.now(); const f = (n) => { t.push(n - last); last = n; if (t.length < 420) requestAnimationFrame(f); else { t.sort((a, b) => a - b); ok([1000 / (t.reduce((a, b) => a + b) / t.length), 1000 / t[Math.floor(t.length * 0.99)]].map(Math.round)); } }; requestAnimationFrame(f); })); };
  const a = await run(-2.6, 4.8, 0.7), b = await run(-1, 13, 0.2), c = await run(6.4, 2, 3.3); console.log(`${q.padEnd(7)} ${gpu}: living ${a[0]} (1% low ${a[1]}), garden ${b[0]} (${b[1]}), cafe ${c[0]} (${c[1]}), load ${(g.loadMs / 1000).toFixed(1)} s`); await g.browser.close();
}
