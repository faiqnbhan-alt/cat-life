/** Runs every browser check side by side: three parts with a keyboard, touch, and the tutorial. */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('.', import.meta.url)), t0 = Date.now();
const jobs = [['keyboard A', 'run.mjs', { PART: 'A' }], ['keyboard B', 'run.mjs', { PART: 'B' }], ['keyboard C', 'run.mjs', { PART: 'C' }], ['touch', 'touch.mjs', {}], ['tutorial', 'features.mjs', { PART: 'tutorial' }], ['new features', 'features.mjs', { PART: 'rest' }], ['photos and controller', 'extras.mjs', {}], ['Bahasa Melayu', 'malay.mjs', {}], ['graphics', 'graphics.mjs', { PART: 'views' }], ['graphics changes', 'graphics.mjs', { PART: 'changes' }]];
const run = ([name, file, env]) => new Promise((done) => { let out = ''; const p = spawn(process.execPath, [dir + file], { env: { ...process.env, ...env } }); p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', (code) => { console.log(`\n== ${name} (${((Date.now() - t0) / 1000).toFixed(0)} s)\n${out.trim()}`); done({ name, code, pass: (out.match(/^PASS/gm) ?? []).length, fail: (out.match(/^FAIL.*/gm) ?? []) }); }); });
const r = await Promise.all(jobs.map(run)); const pass = r.reduce((n, x) => n + x.pass, 0), fail = r.flatMap((x) => x.fail.map((f) => `${x.name}: ${f}`));
console.log(`\n${pass} of ${pass + fail.length} passed${fail.length ? `\n${fail.join('\n')}` : ''}`); process.exit(fail.length || r.some((x) => x.code) ? 1 : 0);
