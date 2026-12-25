import { chromium } from 'playwright-core';
import fs from 'fs'; import path from 'path';
const [out, cols, w, ...files] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome' }); const p = await b.newPage({ viewport: { width: cols * w, height: 400 } });
await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${w}px);background:#222">${files.map((f) => `<div style="position:relative"><img style="width:${w}px;display:block" src="data:image/png;base64,${fs.readFileSync(`test-output/${f}.png`).toString('base64')}"><b style="position:absolute;left:4px;top:2px;color:#f0f;font:14px sans-serif">${f}</b></div>`).join('')}</body>`);
await p.screenshot({ path: `test-output/${out}.png`, fullPage: true }); await b.close();
