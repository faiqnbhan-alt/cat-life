import * as THREE from 'three';
import type { Mat } from './builder';

/** Every texture is painted in code, so there are no asset licences to track. */
type Paint = (c: CanvasRenderingContext2D, s: number, r: () => number) => void;
const rng = (seed: number) => (): number => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const cache = new Map<string, THREE.CanvasTexture>(), others = new Map<string, THREE.Texture>();
export let anisotropy = 4;
export const setAnisotropy = (n: number): void => { if (n === anisotropy) return; anisotropy = n; for (const l of [cache, others]) l.forEach((t) => { t.anisotropy = n; t.needsUpdate = true; }); };
/** Lets a texture made elsewhere follow the same sharpness setting. */
export const keepSharp = (key: string, t: THREE.Texture): void => { t.anisotropy = anisotropy; others.set(key, t); };
function paint(key: string, size: number, fn: Paint, colour = true): THREE.CanvasTexture {
  const k = `${key}${colour}`, hit = cache.get(k); if (hit) return hit;
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const c = cv.getContext('2d') as CanvasRenderingContext2D; fn(c, size, rng(key.length * 7919 + size));
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropy; if (colour) t.colorSpace = THREE.SRGBColorSpace; cache.set(k, t); return t;
}
const grey = (v: number): string => `rgb(${v | 0},${v | 0},${v | 0})`;
const speckle = (c: CanvasRenderingContext2D, s: number, r: () => number, n: number, lo: number, hi: number, a: number, w = 2): void => { c.globalAlpha = a; for (let i = 0; i < n; i++) { c.fillStyle = grey(lo + r() * (hi - lo)); c.fillRect(r() * s, r() * s, 1 + r() * w, 1 + r() * w); } c.globalAlpha = 1; };

const wood: Paint = (c, s, r) => { c.fillStyle = '#f2f2f2'; c.fillRect(0, 0, s, s); for (let i = 0; i < 90; i++) { const x = r() * s, w = 1 + r() * 5; c.strokeStyle = `rgba(${r() < 0.5 ? '90,60,40' : '255,250,240'},${0.05 + r() * 0.13})`; c.lineWidth = w; c.beginPath(); for (let y = 0; y <= s; y += s / 16) c.lineTo(x + Math.sin((y / s) * Math.PI * 2 + i) * (2 + (i % 5)), y); c.stroke(); } };
/** Threads over and under, each a little different, with a few thick ones. */
const fabric: Paint = (c, s, r) => {
  c.fillStyle = '#d9d9d9'; c.fillRect(0, 0, s, s); const n = 64, q = s / n, warp = Array.from({ length: n }, () => 222 + r() * 26), weft = Array.from({ length: n }, () => 218 + r() * 28);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const over = (i + j) % 2 === 0, v = (over ? warp[i] : weft[j]) + r() * 8; c.fillStyle = grey(v); if (over) c.fillRect(i * q + 0.6, j * q - 0.8, q - 1.2, q + 1.6); else c.fillRect(i * q - 0.8, j * q + 0.6, q + 1.6, q - 1.2); }
};
/** Woven cane: three directions of thin strips with small openings between them. */
const rattan: Paint = (c, s) => {
  c.fillStyle = '#a58c66'; c.fillRect(0, 0, s, s); const n = 8, q = s / n; c.lineCap = 'butt';
  const strip = (w: number, col: string, off: number): void => { c.strokeStyle = col; c.lineWidth = w; for (let i = -1; i <= n; i++) { const p = i * q + off; c.beginPath(); c.moveTo(p, 0); c.lineTo(p, s); c.stroke(); c.beginPath(); c.moveTo(0, p); c.lineTo(s, p); c.stroke(); } };
  const cross = (w: number, col: string): void => { c.strokeStyle = col; c.lineWidth = w; for (let i = -n; i <= n; i++) { c.beginPath(); c.moveTo(i * q, 0); c.lineTo(i * q + s, s); c.stroke(); c.beginPath(); c.moveTo(i * q + s, 0); c.lineTo(i * q, s); c.stroke(); } };
  cross(q * 0.2, '#b79f78'); cross(q * 0.12, '#efe0c0'); for (const o of [0.36, 0.64]) { strip(q * 0.17, '#bfa77f', q * o); strip(q * 0.1, '#fff6df', q * o); }
};
const shag: Paint = (c, s, r) => { c.fillStyle = '#d8d8d8'; c.fillRect(0, 0, s, s); for (let i = 0; i < 9000; i++) { const x = r() * s, y = r() * s, a = r() * 6.28, l = 3 + r() * 7; c.strokeStyle = `rgba(${r() < 0.5 ? '120,116,118' : '255,255,255'},.32)`; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } };
const plaster: Paint = (c, s, r) => { c.fillStyle = '#fbfbfb'; c.fillRect(0, 0, s, s); speckle(c, s, r, 9000, 225, 255, 0.35, 3); };
/** Many small overlapping leaves, each with a lit side. */
const leaf: Paint = (c, s, r) => {
  c.fillStyle = '#b9b9b9'; c.fillRect(0, 0, s, s);
  for (let i = 0; i < 900; i++) { const x = r() * s, y = r() * s, a = r() * 6.28, l = 8 + r() * 10, v = 165 + r() * 90; for (const [ox, oy] of [[0, 0], [s, 0], [-s, 0], [0, s], [0, -s]]) { if (x + ox < -20 || x + ox > s + 20 || y + oy < -20 || y + oy > s + 20) continue; c.save(); c.translate(x + ox, y + oy); c.rotate(a); c.fillStyle = `rgb(${v * 0.92 | 0},${v | 0},${v * 0.8 | 0})`; c.beginPath(); c.ellipse(0, 0, l, l * 0.42, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(70,90,50,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-l, 0); c.lineTo(l, 0); c.stroke(); c.restore(); } }
};
const paper: Paint = (c, s, r) => { c.fillStyle = '#fafafa'; c.fillRect(0, 0, s, s); speckle(c, s, r, 3000, 210, 255, 0.4, 2); for (let y = 0; y < s; y += 8) { c.fillStyle = 'rgba(120,90,50,.05)'; c.fillRect(0, y, s, 3); } };

export const FLOORS: Record<string, { size: number; paint: Paint; bump?: Paint; rough: number }> = {
  marble: { size: 1.6, rough: 0.16, paint: (c, s, r) => { const q = s / 2; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const g = 244 + r() * 7; c.fillStyle = `rgb(${g},${g - 1},${g - 4})`; c.fillRect(i * q, j * q, q, q); c.save(); c.beginPath(); c.rect(i * q, j * q, q, q); c.clip(); for (let k = 0; k < 5; k++) { c.strokeStyle = `rgba(150,150,158,${0.08 + r() * 0.14})`; c.lineWidth = 1 + r() * 3; c.beginPath(); let x = i * q + r() * q, y = j * q; c.moveTo(x, y); while (y < (j + 1) * q) { x += (r() - 0.42) * 46; y += 22 + r() * 26; c.lineTo(x, y); } c.stroke(); } c.restore(); c.strokeStyle = '#c3c1ba'; c.lineWidth = 3; c.strokeRect(i * q, j * q, q, q); } } },
  tile: { size: 0.8, rough: 0.28, paint: (c, s, r) => { const n = 4, q = s / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = 238 + r() * 14; c.fillStyle = `rgb(${v - 6},${v},${v})`; c.fillRect(i * q, j * q, q, q); if ((i + j) % 2) { c.fillStyle = 'rgba(47,127,155,.16)'; c.beginPath(); c.moveTo((i + 0.5) * q, j * q + 12); c.lineTo((i + 1) * q - 12, (j + 0.5) * q); c.lineTo((i + 0.5) * q, (j + 1) * q - 12); c.lineTo(i * q + 12, (j + 0.5) * q); c.fill(); } c.strokeStyle = '#c4cfcf'; c.lineWidth = 4; c.strokeRect(i * q, j * q, q, q); } } },
  // Peranakan-style patterned tiles
  check: { size: 0.9, rough: 0.3, paint: (c, s) => { const n = 2, q = s / n; const cols = [['#f7f1e2', '#2f8f86', '#e8a43a'], ['#f7f1e2', '#cf5a6c', '#2f7f9b']]; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const [bg, a, b] = cols[(i + j) % 2], x = (i + 0.5) * q, y = (j + 0.5) * q; c.fillStyle = bg; c.fillRect(i * q, j * q, q, q); c.save(); c.translate(x, y); for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 2); c.fillStyle = a; c.beginPath(); c.ellipse(0, -q * 0.2, q * 0.075, q * 0.15, 0, 0, 7); c.fill(); c.fillStyle = b; c.beginPath(); c.moveTo(q * 0.5, q * 0.5); c.arc(q * 0.5, q * 0.5, q * 0.24, Math.PI, Math.PI * 1.5); c.fill(); c.fillStyle = bg; c.beginPath(); c.arc(q * 0.5, q * 0.5, q * 0.13, 0, 7); c.fill(); } c.rotate(Math.PI / 4); c.fillStyle = b; for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 2); c.beginPath(); c.ellipse(0, -q * 0.24, q * 0.035, q * 0.09, 0, 0, 7); c.fill(); } c.beginPath(); c.arc(0, 0, q * 0.06, 0, 7); c.fill(); c.restore(); c.strokeStyle = '#cfc6b0'; c.lineWidth = 3; c.strokeRect(i * q, j * q, q, q); } } },
  wood: { size: 1.8, rough: 0.42, paint: (c, s, r) => { const n = 9, q = s / n; for (let i = 0; i < n; i++) { let y = -r() * s; while (y < s) { const l = s * (0.35 + r() * 0.4), v = 205 + r() * 46; c.fillStyle = `rgb(${v},${v - 6},${v - 14})`; c.fillRect(i * q, y, q, l); c.save(); c.beginPath(); c.rect(i * q, y, q, l); c.clip(); for (let k = 0; k < 9; k++) { c.strokeStyle = `rgba(95,58,32,${0.06 + r() * 0.13})`; c.lineWidth = 1 + r() * 2.4; const x = i * q + r() * q; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + r() * 9, y + l * 0.3, x - r() * 9, y + l * 0.7, x + r() * 6, y + l); c.stroke(); } c.restore(); c.strokeStyle = 'rgba(60,35,18,.55)'; c.lineWidth = 2.5; c.strokeRect(i * q, y, q, l); y += l; } } } },
  carpet: { size: 1, rough: 0.95, paint: shag },
  deck: { size: 1.2, rough: 0.7, paint: (c, s, r) => { const n = 8, q = s / n; for (let i = 0; i < n; i++) { const v = 200 + r() * 45; c.fillStyle = grey(v); c.fillRect(i * q, 0, q, s); for (let k = 0; k < 8; k++) { c.strokeStyle = `rgba(80,50,30,${0.08 + r() * 0.14})`; c.lineWidth = 1 + r() * 2; const x = i * q + r() * q; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (r() - 0.5) * 8, s); c.stroke(); } c.fillStyle = 'rgba(30,18,10,.75)'; c.fillRect(i * q, 0, 5, s); } } },
  grass: { size: 2.4, rough: 1, paint: (c, s, r) => { c.fillStyle = '#e2e8cf'; c.fillRect(0, 0, s, s); for (let i = 0; i < 15000; i++) { const x = r() * s, y = r() * s; c.strokeStyle = `rgba(${r() < 0.5 ? '70,110,45' : '235,255,180'},.28)`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 6, y - 5 - r() * 8); c.stroke(); } } },
};
export const floorTexture = (id: string): THREE.CanvasTexture => paint(`floor-${id}`, 1024, FLOORS[id].paint);
export const wallTexture = (): THREE.CanvasTexture => paint('plaster', 512, plaster);

export const floral = (): THREE.CanvasTexture => paint('floral', 512, (c, s, r) => {
  c.fillStyle = '#f7efe6'; c.fillRect(0, 0, s, s);
  const draw = (x: number, y: number, q: number, col: string, dark: string): void => { for (const [ox, oy] of [[0, 0], [s, 0], [-s, 0], [0, s], [0, -s]]) { c.save(); c.translate(x + ox, y + oy); c.rotate(x); for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.fillStyle = col; c.beginPath(); c.ellipse(0, -q * 0.62, q * 0.36, q * 0.56, 0, 0, 7); c.fill(); c.strokeStyle = dark; c.globalAlpha = 0.45; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -q * 0.2); c.lineTo(0, -q); c.stroke(); c.globalAlpha = 1; } c.fillStyle = dark; c.beginPath(); c.arc(0, 0, q * 0.2, 0, 7); c.fill(); c.restore(); } };
  for (let i = 0; i < 26; i++) { c.save(); c.translate(r() * s, r() * s); c.rotate(r() * 6.3); c.fillStyle = i % 2 ? 'rgba(110,116,110,.55)' : 'rgba(150,120,110,.45)'; for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(k * 13, (k % 2 ? 1 : -1) * 9, 13, 5, k % 2 ? 0.6 : -0.6, 0, 7); c.fill(); } c.restore(); }
  for (const [x, y, q, a, b] of [[110, 120, 74, '#e9a08e', '#a8323a'], [360, 90, 52, '#c8373f', '#6f1420'], [250, 300, 82, '#f0b9a6', '#b8473f'], [80, 390, 50, '#cf454a', '#74171f'], [430, 390, 70, '#e79583', '#9c2c35'], [460, 230, 34, '#b52a35', '#5d101a'], [200, 460, 32, '#d8574f', '#7c1b22']] as const) draw(x, y, q, a, b);
});
export const scratchTexture = (): THREE.CanvasTexture => paint('scratch', 256, (c, s, r) => { c.clearRect(0, 0, s, s); for (let i = 0; i < 4; i++) { const x = 45 + i * 52; c.strokeStyle = 'rgba(250,240,220,.95)'; c.lineCap = 'round'; for (let w = 0; w < 3; w++) { c.lineWidth = 13 - w * 4; c.strokeStyle = ['rgba(60,40,30,.55)', 'rgba(250,240,220,.9)', 'rgba(110,80,60,.6)'][w]; c.beginPath(); c.moveTo(x, 18 + i * 7); c.quadraticCurveTo(x + 14, s * 0.5, x - 6 + r() * 8, s - 24 - i * 9); c.stroke(); } } });

export function detailMaps(): Record<Mat, THREE.CanvasTexture | null> {
  return { wood: paint('wood', 512, wood), fabric: paint('fabric', 512, fabric), rattan: paint('rattan', 512, rattan), shag: paint('shag', 512, shag), paint: null, metal: null, glass: null, ceramic: null, plastic: null, leaf: paint('leaf', 512, leaf), glow: null, paper: paint('paper', 256, paper), mirror: null, water: null, cloth: paint('fabric', 512, fabric) };
}
