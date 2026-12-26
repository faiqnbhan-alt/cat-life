import * as THREE from 'three';
import { FLOORS, detailMaps, floorTexture, keepSharp, wallTexture } from './textures';

/** Fine relief for every surface, worked out once from the painted textures and then shared.
 *  One lookup holds everything: red and green tilt the surface, blue is how rough it is (a
 *  quarter means "as the material says") and alpha is how light it is. */
export type ReliefId = 'fabric' | 'shag' | 'wood' | 'paper' | 'rattan' | 'plaster' | 'linen' | `floor-${string}`;
const made = new Map<ReliefId, THREE.DataTexture>(), N = 512;
type Field = Float32Array;
const at = (h: Field, x: number, y: number): number => h[((y + N) % N) * N + ((x + N) % N)];
/** Lightness of a painted texture, read back and brought to one size. */
function lightness(t: THREE.CanvasTexture): Field {
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D; g.imageSmoothingQuality = 'high'; g.drawImage(t.image as HTMLCanvasElement, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N).data, h = new Float32Array(N * N); for (let i = 0; i < h.length; i++) h[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255; return h;
}
function blur(h: Field, r: number): Field { let a = h; for (const [dx, dy] of [[1, 0], [0, 1]]) { const b = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (let k = -r; k <= r; k++) s += at(a, x + dx * k, y + dy * k); b[y * N + x] = s / (2 * r + 1); } a = b; } return a; }
/** Smooth random hills that repeat at the edges. */
function hills(cells: number, seed: number): Field {
  const v = Array.from({ length: cells * cells }, (_, i) => { const q = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return q - Math.floor(q); }), h = new Float32Array(N * N), s = (t: number): number => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x / N) * cells, w = (y / N) * cells, i = Math.floor(u), j = Math.floor(w), a = s(u - i), b = s(w - j), i1 = (i + 1) % cells, j1 = (j + 1) % cells; h[y * N + x] = (v[j * cells + i] * (1 - a) + v[j * cells + i1] * a) * (1 - b) + (v[j1 * cells + i] * (1 - a) + v[j1 * cells + i1] * a) * b; }
  return h;
}
/** Tiles with a sunk joint, rounded edges and a very slight tilt each, so reflections break up. */
function tiles(n: number, gap: number, edge: number): { h: Field; joint: Field } {
  const h = new Float32Array(N * N), joint = new Float32Array(N * N), q = N / n;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x % q, w = y % q, d = Math.min(u, q - u, w, q - w), i = Math.floor(x / q), j = Math.floor(y / q), k = Math.min(1, Math.max(0, (d - gap) / edge)); joint[y * N + x] = 1 - Math.min(1, Math.max(0, (d - gap) / 1.5 + 0.5)); h[y * N + x] = k * (2 - k) + ((u / q - 0.5) * Math.sin(i * 3.1 + j * 5.7) + (w / q - 0.5) * Math.cos(i * 4.3 + j * 2.9)) * 0.35; }
  return { h, joint };
}
function pack(h: Field, depth: number, rough: (i: number) => number, light?: Field): THREE.DataTexture {
  const d = new Uint8Array(N * N * 4), byte = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255)));
  // Canvas rows run down, texture rows run up.
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, k = ((N - 1 - y) * N + x) * 4, nx = (at(h, x - 1, y) - at(h, x + 1, y)) * depth, ny = (at(h, x, y + 1) - at(h, x, y - 1)) * depth, l = Math.hypot(nx, ny, 1); d[k] = byte((nx / l) * 0.5 + 0.5); d[k + 1] = byte((ny / l) * 0.5 + 0.5); d[k + 2] = byte(rough(i) / 4); d[k + 3] = byte(light ? Math.pow(light[i], 2.2) : 1); }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const make = (id: ReliefId): THREE.DataTexture => {
  const maps = detailMaps();
  if (id === 'plaster') { const a = hills(9, 1), b = hills(37, 2), c = lightness(wallTexture()); return pack(a.map((v, i) => v * 1.6 + b[i] * 0.5 + c[i] * 0.25), 2.2, () => 1); }
  if (id === 'linen') { const h = new Float32Array(N * N), a = hills(41, 3); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = Math.floor(x / 4), j = Math.floor(y / 4), over = (i + j) % 2 === 0, u = ((over ? x : y) % 4) / 3 - 0.5; h[y * N + x] = (1 - u * u * 2.4) * (0.75 + 0.5 * at(a, over ? i * 9 : x, over ? y : j * 9)); } return pack(h, 0.5, () => 1, blur(h, 1).map((v) => 0.86 + v * 0.14)); }
  if (id.startsWith('floor-')) {
    const f = id.slice(6), l = lightness(floorTexture(f));
    if (f === 'marble' || f === 'tile' || f === 'check') { const { h, joint } = tiles(f === 'tile' ? 4 : 2, f === 'marble' ? 1 : 1.6, f === 'marble' ? 3 : 6), soft = hills(7, 4), base = FLOORS[f].rough; return pack(h, f === 'marble' ? 0.55 : 0.8, (i) => (joint[i] > 0.4 ? 0.85 / base : 0.75 + soft[i] * 0.6)); }
    if (f === 'carpet') return pack(l, 3, () => 1);
    const s = blur(l, 1), g = hills(11, 5); return pack(s, f === 'deck' ? 3 : 2.2, (i) => 0.72 + g[i] * 0.35 + (1 - s[i]) * 1.1);
  }
  const m = maps[id as 'wood']; if (!m) throw new Error(`No texture for ${id}`); const l = lightness(m);
  if (id === 'wood') { const s = blur(l, 1), g = hills(6, 6); return pack(s, 2.4, (i) => 0.7 + g[i] * 0.45 + (1 - s[i]) * 1.4); }
  if (id === 'fabric') return pack(blur(l, 1), 5, () => 1, l);
  if (id === 'shag') return pack(blur(l, 1), 5.5, () => 1, l);
  if (id === 'rattan') return pack(blur(l, 1), 3.4, (i) => 0.8 + (1 - l[i]) * 0.8);
  return pack(l, 1.2, () => 1);
};
export function relief(id: ReliefId): THREE.DataTexture { let t = made.get(id); if (!t) { made.set(id, (t = make(id))); keepSharp(`relief-${id}`, t); } return t; }
/** What a material needs so that its normal map is read as a relief. See lighting.ts. */
export const RELIEF = { STANDARD: '', PACKED: '' } as const;
