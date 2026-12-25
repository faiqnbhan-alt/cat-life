import { open, sleep } from './lib.mjs';
const g = await open({ quality: 'high', width: 1400, height: 760 });
await g.ev(() => { document.querySelector('.menu').style.display = 'none'; document.querySelector('.bubbles').style.display = 'none'; });
const V = { living: [-1.0, 1.6, 5.3, -5.6, 0.6, 1.2, 62], kitchen: [-4.6, 1.6, -1.6, -7, 0.7, -4.8, 68], dining: [-0.9, 1.6, -1.5, -2.6, 0.7, -4.6, 68], bath: [1.6, 1.6, -1.3, 0.5, 0.5, -4.8, 68], litter: [3.9, 1.7, -1.3, 3.0, 0.4, -4.2, 68], bed2: [6.6, 1.7, -1.2, 6.1, 0.4, -4.6, 70], hall: [-0.2, 1.4, -0.1, 6, 0.6, 0.0, 65], bed1: [4.6, 1.7, 1.2, 1.2, 0.5, 4.2, 70], cafe: [5.3, 1.6, 1.1, 7, 0.5, 4.4, 72], balcony: [8.4, 1.6, 2.4, 10.6, 0.4, -2.0, 70], garden: [-7.5, 2.2, 14.4, 1.5, 0.3, 8.5, 60], front: [5, 6, 24, -1, 1.5, 4, 50] };
const shot = async (n, v, h) => { await g.ev(([v, h]) => { window.__cat.cam.free = v; window.__cat.world.minutes = h * 60; }, [v, h]); await sleep(450); await g.shot(`t-${n}`); };
for (const k in V) await shot(k, V[k], 10); await shot('living-eve', V.living, 18.4); await shot('living-night', V.living, 21.5); await shot('garden-night', V.garden, 22); await shot('top', [0, 19, 3.2, 0, 0, 3, 50], 12);
console.log(g.errors.filter((e) => !/deprecated|X3595/.test(e)).join('\n')); await g.browser.close();
