import { open, sleep, startGame } from './lib.mjs';
const g = await open({ quality: 'high' }); console.log('load ms', g.loadMs); await sleep(1500); await g.shot('menu');
console.log(await g.ev(() => { const c = document.querySelector('canvas'), gl = c.getContext('webgl2'), e = gl.getExtension('WEBGL_debug_renderer_info'); return e && gl.getParameter(e.UNMASKED_RENDERER_WEBGL); }));
await startGame(g); await sleep(2500); await g.shot('play'); console.log('fps', await g.ev(() => window.__cat.useGame.getState().fps));
console.log(g.errors.slice(0, 12).join('\n')); await g.browser.close();
