import { FurnitureBuilder as B } from './builder';
import { SHELF_Y } from '../config/skills';

const WOOD = '#b98352', DARKWOOD = '#7b4f33', PALE = '#e2c49a', WHITE = '#f6f4ee';
export type Opts = { color?: string; accent?: string; w?: number; d?: number; h?: number; owner?: 'fahim' | 'dhilah' | 'juwan'; label?: string };
type Def = (b: B, o: Opts) => void;

/** Local space: +z is the front, y = 0 is the floor. */
export const FURNITURE: Record<string, Def> = {
  sofa(b, o) {
    const w = o.w ?? 2.3, c = o.color ?? '#3f8f86', a = o.accent ?? '#ffb930';
    b.box(w, 0.2, 0.92, 0, 0.2, 0, 'fabric', c, { round: 0.06 });
    b.box(w, 0.62, 0.24, 0, 0.55, -0.36, 'fabric', c, { round: 0.1 });
    for (const s of [-1, 1]) b.box(0.22, 0.5, 0.92, s * (w / 2 - 0.11), 0.37, 0, 'fabric', c, { round: 0.09 });
    const n = w > 1.5 ? 3 : 1, cw = (w - 0.46) / n;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.23 + cw * (i + 0.5);
      b.box(cw - 0.015, 0.16, 0.66, x, 0.37, 0.1, 'fabric', c, { round: 0.06 });
      b.box(cw - 0.03, 0.4, 0.16, x, 0.63, -0.2, 'fabric', c, { round: 0.07, rx: -0.16 });
      b.spot({ kind: 'humanSit', x, y: 0.45, z: 0.12, yaw: 0, label: 'sofa', use: 'tv' });
      b.spot({ kind: 'sleep', x, y: 0.45, z: 0.14, yaw: i % 2 ? 0.6 : -0.5, label: n > 1 ? 'Sofa' : 'Armchair', comfort: 0.95 });
    }
    b.box(0.36, 0.36, 0.13, -w / 2 + 0.42, 0.62, 0.02, 'fabric', a, { round: 0.06, rx: -0.3, rz: 0.12 });
    if (n > 1) b.box(0.36, 0.36, 0.13, w / 2 - 0.42, 0.62, 0.02, 'fabric', '#e8436a', { round: 0.06, rx: -0.3, rz: -0.12 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(0.025, 0.02, 0.1, sx * (w / 2 - 0.12), 0.05, sz * 0.36, 'wood', DARKWOOD, { seg: 8 });
    b.solid(w, 0.45, 0.9, 0, 0, 0).solid(w, 0.4, 0.24, 0, 0.45, -0.36, { cam: false }).solid(0.2, 0.17, 0.9, -w / 2 + 0.1, 0.45, 0, { cam: false }).solid(0.2, 0.17, 0.9, w / 2 - 0.1, 0.45, 0, { cam: false });
    b.spot({ kind: 'scratch', x: w / 2 + 0.17, y: 0, z: 0.2, yaw: -Math.PI / 2, label: n > 1 ? 'sofa' : 'armchair', scratchType: n > 1 ? 'sofa' : 'armchair' });
    b.spot({ kind: 'hide', x: 0, y: 0, z: -0.68, yaw: Math.PI / 2, label: n > 1 ? 'Behind the sofa' : 'Behind the armchair', hideType: 'behindSofa' });
    b.spot({ kind: 'perch', x: 0, y: 0.85, z: -0.36, yaw: 0, label: 'Sofa back' });
  },
  coffeeTable(b) {
    b.box(1.15, 0.05, 0.62, 0, 0.42, 0, 'wood', WOOD, { round: 0.02 }).solid(1.15, 0.05, 0.62, 0, 0.395, 0);
    b.box(1.0, 0.025, 0.5, 0, 0.13, 0, 'rattan', PALE);
    b.legs(1.1, 0.58, 0.4, 0.05, 'wood', DARKWOOD);
    b.spot({ kind: 'hide', x: 0, y: 0, z: 0, yaw: 0, label: 'Under the coffee table', hideType: 'underTable' });
    b.prop('mug', -0.36, 0.45, 0.1).prop('remote', 0.02, 0.45, 0.14, 0.4).prop('vase', 0.34, 0.45, -0.05).prop('book', -0.1, 0.45, -0.16, 0.2);
  },
  tvStand(b) {
    b.box(1.9, 0.42, 0.42, 0, 0.27, 0, 'wood', WOOD).solid(1.9, 0.48, 0.42, 0, 0, 0);
    for (let i = -1; i <= 1; i++) b.box(0.58, 0.32, 0.02, i * 0.62, 0.27, 0.215, 'rattan', PALE).ball(0.014, 0.014, 0.014, i * 0.62 + 0.22, 0.27, 0.235, 'metal', '#d8b25a');
    b.box(0.34, 0.03, 0.2, 0, 0.5, -0.02, 'plastic', '#1b1d22').box(0.05, 0.12, 0.05, 0, 0.56, -0.05, 'plastic', '#1b1d22');
    b.box(1.36, 0.8, 0.05, 0, 1.0, -0.05, 'plastic', '#14161a', { round: 0.012 }).solid(1.36, 0.8, 0.07, 0, 0.6, -0.05, { cam: false });
    b.spot({ kind: 'tv', x: 0, y: 0, z: 0.62, yaw: Math.PI, label: 'television' });
    b.prop('photo', -0.82, 0.48, 0.02).prop('plantSmall', 0.84, 0.48, 0);
  },
  bookshelf(b) {
    b.box(1.2, 1.9, 0.03, 0, 0.95, -0.15, 'wood', WOOD);
    for (const s of [-1, 1]) b.box(0.035, 1.9, 0.34, s * 0.585, 0.95, 0, 'wood', WOOD);
    const ys = [0.05, 0.45, 0.86, 1.27, 1.88];
    for (const y of ys) b.box(1.16, 0.03, 0.33, 0, y, 0, 'wood', WOOD).solid(1.2, 0.04, 0.34, 0, y - 0.02, 0, { cam: false });
    b.solid(1.2, 1.9, 0.05, 0, 0, -0.15).solid(0.04, 1.9, 0.34, -0.585, 0, 0, { cam: false }).solid(0.04, 1.9, 0.34, 0.585, 0, 0, { cam: false });
    b.solid(1.2, 0.4, 0.34, 0, 0, 0, { cam: false });
    const cols = ['#e8436a', '#2f7f9b', '#ffb930', '#3f8f86', '#7a5aa8', '#efe6d2', '#c65b34'];
    let k = 3;
    const rows: [number, number, number][] = [[0.065, -0.52, 0.5], [0.465, -0.52, 0.05], [0.875, -0.1, 0.5]];
    for (const [y, x0, x1] of rows) for (let x = x0; x < x1;) {
      const t = 0.026 + ((k * 7) % 5) * 0.006, h = 0.2 + ((k * 11) % 6) * 0.018;
      b.box(t, h, 0.18, x + t / 2, y + h / 2, 0.02, 'paper', cols[k % cols.length], { round: 0.004 }); x += t + 0.003; k++;
    }
    b.prop('globe', 0.32, 0.465, 0.04).prop('figurine', -0.38, 0.875, 0.05).prop('candle', -0.3, 1.285, 0.05).prop('vase', 0.1, 1.285, 0.05).prop('photo', 0.4, 1.285, 0.04);
    b.spot({ kind: 'perch', x: 0, y: 1.9, z: 0, yaw: 0, label: 'Top of the bookshelf' });
  },
  /** A single shelf too high for an ordinary jump. */
  highShelf(b, o) {
    b.sbox(0.62, 0.035, 0.27, 0, SHELF_Y - 0.018, 0, 'wood', WOOD); for (const s of [-1, 1]) b.box(0.025, 0.16, 0.025, s * 0.24, SHELF_Y - 0.11, -0.115, 'metal', '#d8b25a').box(0.025, 0.025, 0.2, s * 0.24, SHELF_Y - 0.05, -0.03, 'metal', '#d8b25a', { rx: 0.35 });
    b.box(0.34, 0.03, 0.22, 0.1, SHELF_Y + 0.012, 0, 'shag', '#ffb930').prop(o.label ?? 'candle', -0.22, SHELF_Y, 0.02).spot({ kind: 'perch', x: 0.08, y: SHELF_Y, z: 0, yaw: 0, label: 'High shelf' });
  },
  catSteps(b) {
    b.sbox(0.42, 0.04, 0.3, -0.3, 0.68, 0, 'wood', PALE).sbox(0.42, 0.04, 0.3, 0.28, 1.28, 0, 'wood', PALE);
    b.box(0.38, 0.02, 0.27, -0.3, 0.71, 0, 'shag', '#e8436a').box(0.38, 0.02, 0.27, 0.28, 1.31, 0, 'shag', '#2f7f9b');
    b.spot({ kind: 'perch', x: -0.3, y: 0.7, z: 0, yaw: 0, label: 'Low wall step' }).spot({ kind: 'perch', x: 0.28, y: 1.3, z: 0, yaw: 0, label: 'High wall step' });
  },
  windowBench(b, o) {
    const w = o.w ?? 1.5;
    b.box(w, 0.36, 0.42, 0, 0.2, 0, 'wood', WHITE).box(w, 0.09, 0.44, 0, 0.42, 0, 'fabric', o.color ?? '#5b86b8', { round: 0.04 }).solid(w, 0.46, 0.44, 0, 0, 0);
    b.box(0.34, 0.3, 0.12, -w / 2 + 0.24, 0.6, -0.08, 'fabric', o.accent ?? '#ffb930', { round: 0.05, rx: -0.25 });
    b.spot({ kind: 'window', x: 0.12, y: 0.46, z: 0, yaw: Math.PI, label: 'Window seat' });
    b.spot({ kind: 'sleep', x: -0.2, y: 0.46, z: 0.02, yaw: 0.5, label: 'Window seat', comfort: 0.9 });
  },
  sideboard(b, o) {
    const w = o.w ?? 1.4;
    b.sbox(w, 0.72, 0.36, 0, 0.42, 0, 'wood', o.color ?? DARKWOOD).solid(w, 0.1, 0.36, 0, 0, 0);
    const n = Math.round(w / 0.46);
    for (let i = 0; i < n; i++) b.box(w / n - 0.03, 0.62, 0.02, -w / 2 + (i + 0.5) * (w / n), 0.42, 0.185, 'rattan', PALE).ball(0.014, 0.014, 0.014, -w / 2 + (i + 0.82) * (w / n), 0.46, 0.2, 'metal', '#d8b25a');
    b.prop('vaseTall', -w * 0.33, 0.78, 0).prop('bowlFruit', w * 0.03, 0.78, 0.02).prop('photo', w * 0.34, 0.78, 0);
    b.spot({ kind: 'perch', x: w * 0.18, y: 0.78, z: 0, yaw: 0, label: 'Sideboard' });
  },
  floorLamp(b) {
    b.cyl(0.14, 0.15, 0.03, 0, 0.015, 0, 'metal', '#3b3b3f').cyl(0.014, 0.014, 1.45, 0, 0.74, 0, 'metal', '#3b3b3f', { seg: 8 });
    b.cyl(0.13, 0.2, 0.26, 0, 1.52, 0, 'glow', '#ffe2ad').solid(0.12, 1.6, 0.12, 0, 0, 0, { cam: false, see: false });
  },
  scratchPost(b) {
    b.box(0.46, 0.05, 0.46, 0, 0.025, 0, 'fabric', '#3f8f86').cyl(0.06, 0.06, 0.8, 0, 0.44, 0, 'rattan', '#d9b684').box(0.34, 0.05, 0.34, 0, 0.86, 0, 'fabric', '#3f8f86', { round: 0.02 });
    b.solid(0.14, 0.84, 0.14, 0, 0, 0, { cam: false, see: false }).solid(0.34, 0.05, 0.34, 0, 0.835, 0, { cam: false, see: false });
    b.spot({ kind: 'scratch', x: 0, y: 0, z: 0.26, yaw: Math.PI, label: 'scratching post', scratchType: 'post' });
    b.spot({ kind: 'perch', x: 0, y: 0.885, z: 0, yaw: 0, label: 'Scratching post' });
  },
  catTree(b) {
    const c = '#b8a88f', p = '#e0c79c';
    b.sbox(0.8, 0.07, 0.6, 0, 0.035, 0, 'shag', c);
    b.cyl(0.05, 0.05, 0.5, -0.27, 0.3, 0, 'rattan', p).cyl(0.05, 0.05, 1.1, 0.27, 0.6, -0.12, 'rattan', p).cyl(0.05, 0.05, 0.55, 0.045, 1.42, -0.14, 'rattan', p);
    b.sbox(0.42, 0.05, 0.42, -0.22, 0.57, 0.02, 'shag', c).sbox(0.44, 0.05, 0.42, 0.23, 1.14, -0.06, 'shag', c).sbox(0.42, 0.06, 0.38, -0.13, 1.7, -0.1, 'shag', c);
    b.box(0.4, 0.38, 0.38, 0.17, 0.28, 0.06, 'shag', c, { round: 0.04 }).solid(0.4, 0.4, 0.38, 0.17, 0.07, 0.06, { cam: false }).cyl(0.11, 0.11, 0.02, 0.17, 0.28, 0.255, 'plastic', '#3a332d', { rx: Math.PI / 2 });
    b.ball(0.035, 0.035, 0.035, -0.4, 0.4, 0.2, 'fabric', '#e8436a').cyl(0.004, 0.004, 0.14, -0.4, 0.49, 0.2, 'plastic', '#efe6d2', { seg: 6 });
    b.spot({ kind: 'perch', x: -0.22, y: 0.595, z: 0.02, yaw: 0.3, label: 'Cat tree' });
    b.spot({ kind: 'window', x: 0.23, y: 1.165, z: -0.06, yaw: Math.PI, label: 'Cat tree lookout' });
    b.spot({ kind: 'sleep', x: -0.13, y: 1.73, z: -0.1, yaw: 0.8, label: 'Top of the cat tree', comfort: 1 });
    b.spot({ kind: 'scratch', x: -0.27, y: 0.07, z: 0.24, yaw: Math.PI, label: 'cat tree post', scratchType: 'post' });
    b.spot({ kind: 'hide', x: 0, y: 0, z: -0.5, yaw: Math.PI / 2, label: 'Behind the cat tree', hideType: 'behindFurniture' });
  },
  catBox(b, o) {
    const c = '#c99a63', d = '#b5864f', s = 0.5;
    b.box(s, 0.015, s, 0, 0.008, 0, 'paper', d, { round: 0 });
    for (const k of [-1, 1]) {
      b.box(0.014, 0.3, s, k * s / 2, 0.15, 0, 'paper', c, { round: 0 }).solid(0.02, 0.09, s, k * s / 2, 0, 0, { cam: false, see: false });
      b.box(s, 0.3, 0.014, 0, 0.15, k * s / 2, 'paper', c, { round: 0 }).solid(s, 0.09, 0.02, 0, 0, k * s / 2, { cam: false, see: false });
      b.box(0.014, 0.2, s - 0.02, k * (s / 2 + 0.075), 0.265, 0, 'paper', d, { round: 0, rz: -k * 1.05 });
      b.box(s - 0.02, 0.2, 0.014, 0, 0.265, k * (s / 2 + 0.075), 'paper', d, { round: 0, rx: k * 1.05 });
    }
    b.box(0.2, 0.002, 0.08, 0, 0.17, s / 2 + 0.009, 'paper', o.accent ?? '#e8436a', { rx: Math.PI / 2, round: 0 });
    b.spot({ kind: 'hide', x: 0, y: 0.02, z: 0, yaw: 0.4, label: o.label ?? 'Cardboard box', hideType: 'box' });
    b.spot({ kind: 'sleep', x: 0, y: 0.02, z: 0, yaw: -0.4, label: o.label ?? 'Cardboard box', comfort: 0.85 });
  },
  plant(b, o) {
    const h = o.h ?? 1.3;
    b.cyl(0.17, 0.13, 0.3, 0, 0.15, 0, 'ceramic', o.color ?? '#f6f4ee').cyl(0.15, 0.15, 0.02, 0, 0.29, 0, 'paper', '#4a3626').solid(0.3, 0.32, 0.3, 0, 0, 0, { cam: false });
    b.cyl(0.018, 0.028, h - 0.55, 0, 0.3 + (h - 0.55) / 2, 0, 'wood', '#6b8a4a', { seg: 7 });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, t = i / 9, y = 0.5 + t * (h - 0.55), r = 0.26 - t * 0.09;
      b.ball(0.085, 0.012, 0.23, Math.sin(a) * r, y + 0.1, Math.cos(a) * r, 'leaf', i % 2 ? '#4f9a58' : '#3a7f4e', { ry: a, rx: -0.45 + t * 0.2, seg: 8 });
    }
  },
  counter(b, o) {
    const w = o.w ?? 2;
    b.sbox(w, 0.78, 0.56, 0, 0.47, 0, 'paint', o.color ?? '#83aca1').box(w - 0.02, 0.08, 0.48, 0, 0.04, -0.02, 'plastic', '#2c3336').solid(w, 0.08, 0.56, 0, 0, 0);
    b.sbox(w + 0.01, 0.045, 0.62, 0, 0.885, 0.02, 'ceramic', '#f4f2ec', { round: 0.012 });
    const n = Math.max(1, Math.round(w / 0.5));
    for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * (w / n); b.box(w / n - 0.025, 0.7, 0.018, x, 0.47, 0.288, 'paint', o.color ?? '#3f8f86').box(0.12, 0.014, 0.02, x, 0.76, 0.306, 'metal', '#d8b25a'); }
  },
  sinkTop(b) {
    b.box(0.52, 0.02, 0.38, 0, 0.912, 0.04, 'metal', '#b9c2c6').box(0.44, 0.012, 0.3, 0, 0.924, 0.04, 'metal', '#6f7a7e').cyl(0.014, 0.014, 0.22, 0, 1.02, -0.16, 'metal', '#d5dbdd', { seg: 10 }).cyl(0.012, 0.012, 0.16, 0, 1.13, -0.08, 'metal', '#d5dbdd', { rx: Math.PI / 2, seg: 10 });
    b.spot({ kind: 'sink', x: 0, y: 0, z: 0.62, yaw: Math.PI, label: 'sink' });
    b.spot({ kind: 'water', x: 0.2, y: 0.93, z: 0.06, yaw: -1.3, label: 'Dripping tap' });
  },
  stove(b) {
    b.box(0.6, 0.02, 0.5, 0, 0.915, 0.02, 'glass', '#15171b').box(0.56, 0.5, 0.03, 0, 0.44, 0.3, 'metal', '#2b2e33').box(0.46, 0.02, 0.03, 0, 0.7, 0.33, 'metal', '#cfd5d7');
    for (const [x, z] of [[-0.15, -0.1], [0.15, -0.1], [-0.15, 0.13], [0.15, 0.13]]) b.torus(0.07, 0.006, x, 0.928, z, 'metal', '#565c61', { rx: Math.PI / 2 });
    b.cyl(0.11, 0.1, 0.13, 0.15, 0.995, -0.1, 'metal', '#d64a3f').cyl(0.115, 0.115, 0.015, 0.15, 1.065, -0.1, 'metal', '#e6e9ea').ball(0.015, 0.015, 0.015, 0.15, 1.085, -0.1, 'plastic', '#222');
    b.spot({ kind: 'stove', x: 0, y: 0, z: 0.66, yaw: Math.PI, label: 'stove' });
  },
  wallCupboard(b, o) {
    const w = o.w ?? 1.6;
    b.sbox(w, 0.6, 0.32, 0, 1.8, -0.1, 'paint', WHITE);
    const n = Math.round(w / 0.45);
    for (let i = 0; i < n; i++) b.box(w / n - 0.02, 0.56, 0.015, -w / 2 + (i + 0.5) * (w / n), 1.8, 0.068, 'paint', WHITE).box(0.014, 0.1, 0.02, -w / 2 + (i + 0.85) * (w / n), 1.62, 0.085, 'metal', '#d8b25a');
  },
  fridge(b) {
    b.sbox(0.68, 1.75, 0.62, 0, 0.885, 0, 'metal', '#f1dfe0', { round: 0.05 }).box(0.66, 0.012, 0.01, 0, 1.2, 0.312, 'plastic', '#a88f92').box(0.025, 0.4, 0.03, -0.27, 0.9, 0.335, 'metal', '#c5ced1').box(0.025, 0.25, 0.03, -0.27, 1.42, 0.335, 'metal', '#c5ced1');
    b.box(0.1, 0.13, 0.006, 0.1, 1.48, 0.314, 'paper', '#fff6cf', { rz: 0.08 }).box(0.09, 0.09, 0.006, 0.02, 1.3, 0.314, 'paper', '#bfe3ef', { rz: -0.1 }).ball(0.014, 0.014, 0.01, 0.1, 1.53, 0.32, 'plastic', '#e8436a');
    b.spot({ kind: 'perch', x: 0, y: 1.76, z: 0, yaw: 0, label: 'Top of the fridge' });
  },
  table(b, o) {
    const w = o.w ?? 1.6, d = o.d ?? 0.9, h = o.h ?? 0.75;
    b.sbox(w, 0.045, d, 0, h - 0.022, 0, 'wood', o.color ?? WOOD, { round: 0.02 }).legs(w, d, h - 0.045, 0.07, 'wood', o.color ?? WOOD);
    if (w > 1.4) {
      b.box(w * 0.86, 0.004, 0.3, 0, h + 0.002, 0, 'fabric', '#e8436a', { round: 0 });
      b.prop('plate', -0.42, h, 0.24).prop('glass', -0.2, h, 0.28).prop('plate', 0.42, h, -0.24).prop('glass', 0.62, h, -0.2).prop('bowlFruit', 0, h, 0).prop('mug', -0.6, h, -0.2).prop('candle', 0.28, h, 0.02);
      b.spot({ kind: 'hide', x: 0, y: 0, z: 0, yaw: 0.3, label: 'Under the dining table', hideType: 'underTable' });
      b.spot({ kind: 'perch', x: 0.35, y: h, z: 0.18, yaw: 0, label: 'Dining table' });
    } else b.prop('glass', -0.2, h, 0.1).prop('bottle', 0.2, h, -0.08).prop('paperBall', 0.02, h, 0.12);
  },
  chair(b, o) {
    const c = o.color ?? PALE;
    b.box(0.44, 0.045, 0.44, 0, 0.45, 0, 'wood', c).box(0.4, 0.03, 0.4, 0, 0.485, 0.01, 'fabric', o.accent ?? '#3f8f86', { round: 0.015 }).legs(0.44, 0.44, 0.43, 0.04, 'wood', c, false);
    b.box(0.42, 0.22, 0.03, 0, 0.82, -0.2, 'rattan', c, { rx: -0.08 });
    for (const s of [-1, 1]) b.box(0.035, 0.5, 0.035, s * 0.2, 0.7, -0.195, 'wood', c, { rx: -0.08 });
    b.solid(0.42, 0.08, 0.42, 0, 0.42, 0, { cam: false, see: false }).solid(0.42, 0.45, 0.04, 0, 0.5, -0.2, { cam: false, see: false });
    b.spot({ kind: 'humanSit', x: 0, y: 0.5, z: 0.04, yaw: 0, label: 'chair', use: o.label === 'desk' ? 'desk' : o.label === 'relax' ? 'relax' : 'eat', owner: o.owner });
    b.spot({ kind: 'sleep', x: 0, y: 0.5, z: 0.02, yaw: 0.7, label: 'Chair', comfort: 0.6 });
  },
  pantry(b) {
    b.box(1, 2, 0.03, 0, 1, -0.2, 'wood', WHITE);
    for (const s of [-1, 1]) b.box(0.03, 2, 0.42, s * 0.485, 1, 0, 'wood', WHITE).solid(0.04, 2, 0.42, s * 0.485, 0, 0);
    b.box(0.95, 0.03, 0.4, 0, 0.44, 0, 'wood', WHITE).solid(1, 1.56, 0.42, 0, 0.44, 0).solid(1, 2, 0.04, 0, 0, -0.2);
    b.box(0.47, 1.5, 0.02, -0.24, 1.22, 0.21, 'rattan', PALE).box(0.47, 1.5, 0.02, 0.24, 1.22, 0.21, 'rattan', PALE);
    b.box(0.46, 0.4, 0.015, -0.5, 0.23, 0.4, 'rattan', PALE, { ry: 1.35 });
    b.spot({ kind: 'hide', x: 0.05, y: 0, z: -0.02, yaw: 0, label: 'Inside the pantry', hideType: 'cupboard' });
  },
  wardrobe(b, o) {
    const w = o.w ?? 1.3, c = o.color ?? WOOD;
    b.box(w, 2, 0.03, 0, 1, -0.26, 'wood', c).box(w, 0.04, 0.55, 0, 2, 0, 'wood', c).solid(w, 0.05, 0.55, 0, 1.97, 0).solid(w, 2, 0.04, 0, 0, -0.26);
    for (const s of [-1, 1]) b.box(0.03, 2, 0.55, s * (w / 2 - 0.015), 1, 0, 'wood', c).solid(0.04, 2, 0.55, s * (w / 2 - 0.02), 0, 0);
    b.box(w * 0.5, 1.94, 0.025, w * 0.25, 1, 0.26, 'rattan', PALE).solid(w * 0.5, 1.95, 0.04, w * 0.25, 0, 0.26);
    b.box(w * 0.5, 1.94, 0.025, -w * 0.5 - 0.02, 1, 0.48, 'rattan', PALE, { ry: 1.45 });
    b.cyl(0.012, 0.012, w - 0.06, 0, 1.72, 0, 'metal', '#c5ced1', { rz: Math.PI / 2, seg: 8 });
    const cl = ['#e8436a', '#2f7f9b', '#ffb930', '#efe6d2', '#7a5aa8', '#3f8f86'];
    for (let i = 0; i < 6; i++) b.box(0.05, 0.8 + (i % 3) * 0.1, 0.36, -w / 2 + 0.14 + i * (w - 0.24) / 6, 1.26, 0, 'fabric', cl[i], { round: 0.02 });
    b.box(w * 0.4, 0.06, 0.4, -w * 0.24, 0.03, 0, 'fabric', '#e9dfd0', { round: 0.02 });
    b.spot({ kind: 'hide', x: -w * 0.24, y: 0, z: 0, yaw: 0, label: 'Inside the wardrobe', hideType: 'cupboard' });
  },
  /** Flat on the wall. Variants by label: paws, fish, hills, clock, tiles. */
  art(b, o) {
    const w = o.w ?? 0.6, h = o.h ?? 0.45, y = 1.62, c = o.color ?? '#bfe3ef', a = o.accent ?? '#e8436a';
    if (o.label === 'clock') { b.cyl(0.19, 0.19, 0.03, 0, y + 0.1, 0.015, 'wood', DARKWOOD, { rx: Math.PI / 2, seg: 30 }).cyl(0.165, 0.165, 0.034, 0, y + 0.1, 0.015, 'paper', '#fffaf0', { rx: Math.PI / 2, seg: 30 }).box(0.01, 0.1, 0.004, 0, y + 0.14, 0.035, 'plastic', '#222').box(0.075, 0.01, 0.004, 0.032, y + 0.1, 0.035, 'plastic', '#222').ball(0.01, 0.01, 0.006, 0, y + 0.1, 0.036, 'metal', '#e8436a'); return; }
    b.box(w, h, 0.025, 0, y, 0.013, 'wood', o.label === 'hills' ? WHITE : DARKWOOD, { round: 0.004 }).box(w - 0.05, h - 0.05, 0.004, 0, y, 0.027, 'paper', c, { round: 0 });
    if (o.label === 'paws') for (const [x, q] of [[-0.12, -0.07], [0.02, 0.02], [0.14, 0.1]]) { b.ball(0.034, 0.028, 0.003, x, y + q, 0.031, 'paper', a); for (const k of [-1, 0, 1]) b.ball(0.012, 0.015, 0.003, x + k * 0.026, y + q + 0.042 - Math.abs(k) * 0.01, 0.031, 'paper', a); }
    else if (o.label === 'fish') { for (const [x, q, f] of [[-0.09, 0.07, '#ffb930'], [0.1, -0.02, '#e8436a'], [-0.05, -0.1, '#ffffff']] as const) b.ball(0.055, 0.028, 0.003, x, y + q, 0.031, 'paper', f).cyl(0.001, 0.028, 0.04, x - 0.07, y + q, 0.031, 'paper', f, { rz: -Math.PI / 2, seg: 3 }); }
    else { b.ball(w * 0.28, h * 0.22, 0.003, -w * 0.15, y - h * 0.24, 0.0305, 'paper', '#5fa653').ball(w * 0.25, h * 0.16, 0.003, w * 0.2, y - h * 0.27, 0.0315, 'paper', '#8cc067').ball(0.045, 0.045, 0.003, w * 0.18, y + h * 0.18, 0.0305, 'paper', '#ffb930'); }
  },
  bin(b, o) {
    b.prop(o.label ?? 'bin', 0, 0.01, 0);
  },
  bed(b, o) {
    const w = o.w ?? 1, l = 2, c = o.color ?? '#5b86b8';
    b.box(w, 0.1, l, 0, 0.36, 0, 'wood', WOOD).box(w + 0.06, 0.85, 0.07, 0, 0.5, -l / 2, 'rattan', PALE, { round: 0.03 }).legs(w, l, 0.34, 0.07, 'wood', WOOD);
    b.box(w - 0.03, 0.16, l - 0.06, 0, 0.47, 0.01, 'fabric', '#fbfaf5', { round: 0.06 }).box(w + 0.03, 0.09, l * 0.64, 0, 0.545, 0.34, 'fabric', c, { round: 0.045 }).box(w + 0.035, 0.1, 0.2, 0, 0.548, -0.22, 'fabric', o.accent ?? '#ffffff', { round: 0.045 });
    const two = w > 1.3;
    for (const x of two ? [-w / 4, w / 4] : [0]) b.box(two ? 0.62 : 0.6, 0.13, 0.38, x, 0.6, -l / 2 + 0.28, 'fabric', '#ffffff', { round: 0.06, rx: -0.12 });
    b.solid(w, 0.27, l, 0, 0.32, 0).solid(w + 0.06, 0.6, 0.07, 0, 0.32, -l / 2, { cam: false });
    b.spot({ kind: 'humanBed', x: two ? w / 4 : 0, y: 0.56, z: -0.05, yaw: 0, label: 'bed', owner: o.owner });
    b.spot({ kind: 'sleep', x: two ? -w / 4 : w * 0.18, y: 0.59, z: 0.62, yaw: 0.6, label: two ? 'Big bed' : 'Bed', comfort: 1 });
    if (two) b.spot({ kind: 'sleep', x: -w / 4, y: 0.62, z: -0.35, yaw: 2.2, label: 'The good pillow', comfort: 1 });
    b.spot({ kind: 'hide', x: 0, y: 0, z: -0.3, yaw: 0, label: 'Under the bed', hideType: 'underBed' });
    b.spot({ kind: 'scratch', x: w / 2 + 0.17, y: 0, z: 0.5, yaw: -Math.PI / 2, label: 'bed', scratchType: 'bed' });
  },
  nightstand(b, o) {
    b.sbox(0.42, 0.46, 0.36, 0, 0.25, 0, 'wood', WOOD).box(0.36, 0.16, 0.015, 0, 0.36, 0.185, 'rattan', PALE).box(0.36, 0.16, 0.015, 0, 0.16, 0.185, 'rattan', PALE).solid(0.42, 0.05, 0.36, 0, 0, 0);
    b.prop('lamp', -0.08, 0.48, -0.05).prop(o.label ?? 'clock', 0.12, 0.48, 0.06);
  },
  dresser(b) {
    b.sbox(1.1, 0.78, 0.44, 0, 0.42, 0, 'wood', WHITE).solid(1.1, 0.1, 0.44, 0, 0, 0);
    for (const x of [-0.27, 0.27]) for (const y of [0.18, 0.42, 0.66]) b.box(0.5, 0.21, 0.016, x, y, 0.225, 'wood', WHITE).ball(0.014, 0.014, 0.014, x, y, 0.245, 'metal', '#d8b25a');
    b.cyl(0.34, 0.34, 0.03, 0, 1.3, -0.17, 'wood', WOOD, { rx: Math.PI / 2, seg: 32 }).cyl(0.31, 0.31, 0.032, 0, 1.3, -0.165, 'mirror', '#ffffff', { rx: Math.PI / 2, seg: 32 });
    b.prop('perfume', -0.38, 0.81, 0.05).prop('jewelBox', -0.12, 0.81, 0.02).prop('candle', 0.2, 0.81, 0.06).prop('plantSmall', 0.42, 0.81, 0);
  },
  desk(b) {
    b.sbox(1.15, 0.04, 0.56, 0, 0.73, 0, 'wood', WOOD).legs(1.15, 0.56, 0.71, 0.05, 'metal', '#3b3b3f');
    b.box(0.36, 0.018, 0.25, 0, 0.76, 0.06, 'metal', '#c8cfd4').box(0.36, 0.23, 0.012, 0, 0.88, -0.08, 'plastic', '#22262c', { rx: -0.22 }).box(0.33, 0.2, 0.004, 0, 0.88, -0.071, 'glow', '#a9d9ff', { rx: -0.22 });
    b.prop('penCup', 0.4, 0.75, -0.12).prop('mug', -0.4, 0.75, 0.08).prop('paperBall', 0.32, 0.75, 0.14).prop('book', -0.36, 0.75, -0.14);
    b.spot({ kind: 'hide', x: -0.2, y: 0, z: -0.02, yaw: 0, label: 'Under the desk', hideType: 'underTable' });
    b.spot({ kind: 'perch', x: -0.12, y: 0.75, z: -0.1, yaw: 0, label: 'Desk' });
  },
  tub(b) {
    b.sbox(0.75, 0.09, 1.65, 0, 0.1, 0, 'ceramic', WHITE);
    for (const s of [-1, 1]) b.sbox(0.09, 0.5, 1.65, s * 0.33, 0.3, 0, 'ceramic', WHITE, { round: 0.04 }).sbox(0.75, 0.5, 0.09, 0, 0.3, s * 0.78, 'ceramic', WHITE, { round: 0.04 });
    b.solid(0.75, 0.1, 1.65, 0, 0, 0).cyl(0.016, 0.016, 0.2, 0, 0.64, -0.78, 'metal', '#d5dbdd', { seg: 8 }).cyl(0.014, 0.014, 0.16, 0, 0.73, -0.71, 'metal', '#d5dbdd', { rx: Math.PI / 2, seg: 8 });
    b.prop('duck', 0.33, 0.56, 0.5).prop('shampoo', 0.33, 0.56, -0.5);
    b.spot({ kind: 'sleep', x: 0, y: 0.15, z: 0.1, yaw: 0, label: 'Bathtub', comfort: 0.45 });
  },
  toilet(b) {
    b.box(0.4, 0.36, 0.18, 0, 0.62, -0.22, 'ceramic', WHITE, { round: 0.04 }).cyl(0.18, 0.13, 0.38, 0, 0.2, 0.08, 'ceramic', WHITE).cyl(0.2, 0.2, 0.04, 0, 0.42, 0.08, 'ceramic', '#ffffff').solid(0.4, 0.44, 0.6, 0, 0, 0, { cam: false }).solid(0.4, 0.4, 0.18, 0, 0.42, -0.22, { cam: false });
    b.prop('toiletRoll', 0.1, 0.81, -0.22);
  },
  basin(b) {
    b.sbox(0.62, 0.6, 0.42, 0, 0.42, 0, 'wood', PALE).solid(0.62, 0.12, 0.42, 0, 0, 0).sbox(0.66, 0.1, 0.46, 0, 0.77, 0, 'ceramic', WHITE, { round: 0.03 }).box(0.4, 0.01, 0.26, 0, 0.822, 0.02, 'ceramic', '#cfd8d9');
    b.cyl(0.013, 0.013, 0.16, 0, 0.9, -0.16, 'metal', '#d5dbdd', { seg: 8 }).cyl(0.011, 0.011, 0.12, 0, 0.97, -0.1, 'metal', '#d5dbdd', { rx: Math.PI / 2, seg: 8 });
    b.box(0.6, 0.75, 0.025, 0, 1.45, -0.2, 'wood', PALE).box(0.55, 0.7, 0.027, 0, 1.45, -0.198, 'mirror', '#ffffff');
    b.prop('soap', 0.24, 0.825, 0.12).prop('toothCup', -0.25, 0.825, 0.05);
    b.spot({ kind: 'sink', x: 0, y: 0, z: 0.5, yaw: Math.PI, label: 'basin' });
    b.spot({ kind: 'water', x: 0.02, y: 0.82, z: 0.06, yaw: Math.PI, label: 'Basin tap' });
  },
  shelf(b, o) {
    const w = o.w ?? 0.8;
    for (const s of [-1, 1]) b.box(0.03, 1.1, 0.28, s * (w / 2 - 0.015), 0.55, 0, 'wood', PALE).solid(0.03, 1.1, 0.28, s * (w / 2 - 0.015), 0, 0, { cam: false });
    for (const y of [0.08, 0.42, 0.76, 1.09]) b.sbox(w, 0.025, 0.28, 0, y, 0, 'wood', PALE);
    b.solid(w, 0.4, 0.28, 0, 0, 0, { cam: false });
    b.box(w * 0.7, 0.16, 0.2, 0, 0.18, 0, 'rattan', '#c79a62').box(w * 0.4, 0.12, 0.2, -w * 0.18, 0.5, 0, 'fabric', '#fbfaf5', { round: 0.04 }).box(w * 0.4, 0.1, 0.2, -w * 0.18, 0.61, 0, 'fabric', '#5b86b8', { round: 0.04 });
    b.prop('shampoo', w * 0.2, 0.775, 0).prop('plantSmall', -w * 0.2, 1.105, 0).prop('candle', w * 0.2, 1.105, 0);
  },
  washer(b) {
    b.sbox(0.6, 0.86, 0.58, 0, 0.43, 0, 'plastic', '#f4f6f6', { round: 0.03 }).torus(0.19, 0.03, 0, 0.45, 0.295, 'metal', '#b9c2c6').cyl(0.17, 0.17, 0.02, 0, 0.45, 0.295, 'glass', '#33424d', { rx: Math.PI / 2 }).box(0.5, 0.07, 0.01, 0, 0.78, 0.292, 'plastic', '#dfe5e7');
    b.prop('detergent', -0.16, 0.86, -0.05);
    b.spot({ kind: 'sleep', x: 0.08, y: 0.86, z: 0.02, yaw: 0.4, label: 'Washing machine', comfort: 0.7 });
  },
  closet(b) {
    b.box(0.62, 1.8, 0.03, 0, 0.9, -0.17, 'wood', '#8fb7ae').box(0.03, 1.8, 0.36, -0.3, 0.9, 0, 'wood', '#8fb7ae').box(0.03, 1.8, 0.36, 0.3, 0.9, 0, 'wood', '#8fb7ae').box(0.62, 0.03, 0.36, 0, 1.79, 0, 'wood', '#8fb7ae').box(0.58, 0.025, 0.34, 0, 1.3, 0, 'wood', '#8fb7ae').solid(0.62, 1.8, 0.36, 0, 0, 0);
    b.cyl(0.05, 0.05, 0.2, -0.16, 1.41, 0, 'plastic', '#e8436a').cyl(0.05, 0.05, 0.17, -0.02, 1.4, 0, 'plastic', '#ffb930').box(0.12, 0.2, 0.09, 0.15, 1.41, 0, 'plastic', '#2f7f9b');
    b.spot({ kind: 'closet', x: 0, y: 0, z: 0.55, yaw: Math.PI, label: 'cleaning cupboard' });
  },
  litterBox(b, o) {
    const c = o.color ?? '#5b86b8';
    b.box(0.5, 0.02, 0.62, 0, 0.012, 0, 'plastic', c).box(0.46, 0.05, 0.58, 0, 0.045, 0, 'paper', '#e8dcc4', { round: 0.01 });
    for (const s of [-1, 1]) b.box(0.025, 0.13, 0.62, s * 0.24, 0.075, 0, 'plastic', c);
    b.box(0.5, 0.13, 0.025, 0, 0.075, -0.3, 'plastic', c).box(0.5, 0.08, 0.025, 0, 0.05, 0.3, 'plastic', c);
    b.solid(0.5, 0.06, 0.6, 0, 0, 0, { cam: false, see: false });
    b.spot({ kind: 'litter', x: 0, y: 0.06, z: 0, yaw: 0, label: o.label ?? 'Litter box' });
  },
  foodBowl(b, o) {
    b.cyl(0.115, 0.13, 0.055, 0, 0.028, 0, 'ceramic', o.color ?? '#e8436a').torus(0.108, 0.01, 0, 0.056, 0, 'ceramic', o.color ?? '#e8436a', { rx: Math.PI / 2 });
    b.spot({ kind: 'food', x: 0, y: 0, z: 0.27, yaw: Math.PI, label: 'Food bowl' });
  },
  waterBowl(b, o) {
    b.cyl(0.125, 0.135, 0.055, 0, 0.028, 0, 'ceramic', o.color ?? '#2f7f9b').torus(0.118, 0.01, 0, 0.056, 0, 'ceramic', o.color ?? '#2f7f9b', { rx: Math.PI / 2 });
    b.spot({ kind: 'water', x: 0, y: 0, z: 0.28, yaw: Math.PI, label: 'Water bowl' });
  },
  mat(b, o) { b.box(o.w ?? 0.5, 0.008, o.d ?? 2.4, 0, 0.005, 0, 'fabric', o.color ?? '#ffb930', { round: 0 }); },
  foodCabinet(b) {
    b.sbox(0.75, 0.86, 0.38, 0, 0.46, 0, 'paint', '#ffb930').solid(0.75, 0.06, 0.38, 0, 0, 0);
    for (const s of [-1, 1]) b.box(0.35, 0.74, 0.016, s * 0.18, 0.46, 0.196, 'paint', '#ffc751').ball(0.015, 0.015, 0.015, s * 0.05, 0.5, 0.212, 'wood', DARKWOOD);
    b.box(0.2, 0.3, 0.12, -0.2, 1.04, -0.06, 'paper', '#e8436a', { round: 0.03 }).box(0.13, 0.12, 0.004, -0.2, 1.05, 0.003, 'paper', '#fff6e6').prop('treatJar', 0.16, 0.89, 0.02);
  },
  toyBasket(b) {
    b.cyl(0.24, 0.19, 0.24, 0, 0.12, 0, 'rattan', '#c79a62').torus(0.24, 0.018, 0, 0.24, 0, 'rattan', '#a97c48', { rx: Math.PI / 2 }).solid(0.36, 0.24, 0.36, 0, 0, 0, { cam: false });
    b.ball(0.07, 0.07, 0.07, 0.06, 0.24, 0.03, 'fabric', '#e8436a').ball(0.06, 0.06, 0.06, -0.09, 0.24, -0.04, 'fabric', '#2f7f9b').ball(0.055, 0.055, 0.055, -0.03, 0.25, 0.1, 'fabric', '#ffb930');
  },
  rug(b, o) {
    b.box(o.w ?? 2.6, 0.022, o.d ?? 1.8, 0, 0.011, 0, 'shag', o.color ?? '#8d8688', { round: 0.01 });
    if (o.accent) b.box((o.w ?? 2.6) - 0.3, 0.024, (o.d ?? 1.8) - 0.3, 0, 0.012, 0, 'shag', o.accent, { round: 0.01 });
    b.spot({ kind: 'scratch', x: (o.w ?? 2.6) * 0.34, y: 0, z: (o.d ?? 1.8) * 0.3, yaw: 0, label: 'carpet', scratchType: 'carpet' });
    b.spot({ kind: 'sleep', x: -(o.w ?? 2.6) * 0.36, y: 0.02, z: (o.d ?? 1.8) * 0.3, yaw: 1.2, label: 'Fluffy rug', comfort: 0.7 });
  },
  curtain(b, o) {
    const w = o.w ?? 1.8, c = o.color ?? '#f0c6cf';
    b.cyl(0.018, 0.018, w + 0.5, 0, 2.28, 0, 'metal', '#d8b25a', { rz: Math.PI / 2, seg: 10 });
    for (const s of [-1, 1]) b.drape(0.47, 2.2, 0.05, s * (w / 2 - 0.01), 1.14, 0, c, 5);
    b.spot({ kind: 'hide', x: w / 2 + 0.02, y: 0, z: -0.06, yaw: 0, label: 'Behind the curtain', hideType: 'curtain' });
    b.spot({ kind: 'scratch', x: -w / 2 - 0.02, y: 0, z: 0.26, yaw: Math.PI, label: 'curtain', scratchType: 'curtain' });
  },
  console(b) {
    b.sbox(1, 0.04, 0.3, 0, 0.8, 0, 'wood', DARKWOOD).legs(1, 0.3, 0.78, 0.045, 'wood', DARKWOOD).box(0.9, 0.025, 0.26, 0, 0.2, 0, 'rattan', PALE);
    b.prop('vaseTall', -0.36, 0.82, 0).prop('keysBowl', 0.02, 0.82, 0.02).prop('photo', 0.34, 0.82, 0);
    b.spot({ kind: 'hide', x: 0.05, y: 0, z: 0, yaw: Math.PI / 2, label: 'Under the hall table', hideType: 'underTable' });
  },
  shoeRack(b) {
    b.sbox(0.95, 0.5, 0.27, 0, 0.27, 0, 'wood', PALE).solid(0.95, 0.04, 0.27, 0, 0, 0).box(0.92, 0.05, 0.27, 0, 0.545, 0, 'fabric', '#7a5aa8', { round: 0.02 }).solid(0.95, 0.05, 0.27, 0, 0.52, 0);
    for (const x of [-0.3, 0, 0.3]) b.box(0.27, 0.36, 0.014, x, 0.28, 0.14, 'rattan', '#c79a62');
    b.prop('slipper', -0.2, 0.575, 0, 0.3).prop('slipper', 0.12, 0.575, 0.01, -0.2);
  },
  lounger(b, o) {
    b.box(0.62, 0.07, 1.5, 0, 0.32, 0.05, 'rattan', '#c79a62').box(0.58, 0.07, 1.0, 0, 0.385, 0.28, 'fabric', o.color ?? '#ffb930', { round: 0.03 }).box(0.58, 0.07, 0.62, 0, 0.55, -0.44, 'fabric', o.color ?? '#ffb930', { round: 0.03, rx: 0.75 }).legs(0.6, 1.45, 0.3, 0.05, 'wood', DARKWOOD, false).solid(0.62, 0.42, 1.5, 0, 0, 0.05, { cam: false });
    b.spot({ kind: 'humanSit', x: 0, y: 0.42, z: 0.02, yaw: 0, label: 'lounger', use: 'relax' }).spot({ kind: 'sleep', x: 0, y: 0.42, z: 0.42, yaw: 0.5, label: 'Sun lounger', comfort: 0.95 });
  },
  sideTable(b) {
    b.cyl(0.24, 0.24, 0.03, 0, 0.48, 0, 'wood', WOOD, { seg: 28 }).cyl(0.03, 0.04, 0.46, 0, 0.23, 0, 'wood', WOOD).cyl(0.15, 0.16, 0.025, 0, 0.012, 0, 'wood', WOOD).solid(0.4, 0.03, 0.4, 0, 0.465, 0).solid(0.08, 0.46, 0.08, 0, 0, 0, { cam: false, see: false });
    b.prop('glass', -0.08, 0.495, 0.05).prop('book', 0.08, 0.495, -0.04, 0.5);
  },
  planter(b, o) {
    const w = o.w ?? 1.1;
    b.sbox(w, 0.32, 0.3, 0, 0.16, 0, 'wood', '#c9744a').box(w - 0.06, 0.02, 0.24, 0, 0.325, 0, 'paper', '#4a3626');
    const c = ['#e8436a', '#ffb930', '#f3f1ff', '#b98ae0'];
    for (let i = 0; i < Math.round(w * 9); i++) { const x = -w / 2 + 0.09 + (i / (w * 9)) * (w - 0.1), z = Math.sin(i * 5.1) * 0.08, h = 0.12 + ((i * 7) % 5) * 0.025; b.ball(0.05, 0.03, 0.05, x, 0.35, z, 'leaf', '#4f9a58', { seg: 6, tag: 'foliage' }).cyl(0.004, 0.004, h, x, 0.33 + h / 2, z, 'leaf', '#3a7f4e', { seg: 4 }).ball(0.03, 0.022, 0.03, x, 0.34 + h, z, 'fabric', c[i % 4], { seg: 8, tag: 'bloom' }); }
  },
  tree(b, o) {
    const h = o.h ?? 3.2;
    b.cyl(0.13, 0.2, h * 0.6, 0, h * 0.3, 0, 'wood', '#7a5a3e', { seg: 12 }).solid(0.34, h * 0.6, 0.34, 0, 0, 0, { cam: false });
    b.ball(1.1, 0.8, 1.1, 0, h * 0.78, 0, 'leaf', '#5fa653', { tag: 'foliage' }).ball(0.8, 0.6, 0.8, 0.7, h * 0.66, 0.3, 'leaf', '#4f9a58', { tag: 'foliage' }).ball(0.75, 0.6, 0.8, -0.6, h * 0.7, -0.35, 'leaf', '#6fb35c', { tag: 'foliage' }).ball(0.7, 0.5, 0.7, 0.1, h * 0.98, -0.1, 'leaf', '#77ba62', { tag: 'foliage' });
    for (let i = 0; i < 9; i++) b.ball(0.06, 0.07, 0.06, Math.sin(i * 2.4) * 0.95, h * 0.62 + (i % 3) * 0.24, Math.cos(i * 2.4) * 0.95, 'plastic', '#ffb930', { seg: 8 });
    b.spot({ kind: 'scratch', x: 0, y: 0, z: 0.34, yaw: Math.PI, label: 'tree', scratchType: 'tree' });
    b.spot({ kind: 'sleep', x: 0.65, y: 0.01, z: 0.5, yaw: 0.8, label: 'Shade of the mango tree', comfort: 0.65 });
  },
  bush(b, o) {
    const s = o.w ?? 1;
    b.ball(0.55 * s, 0.45, 0.45, 0, 0.36, 0, 'leaf', '#4a8f52', { tag: 'foliage' }).ball(0.4, 0.36, 0.36, 0.42 * s, 0.3, 0.1, 'leaf', '#5fa653', { tag: 'foliage' }).ball(0.4, 0.34, 0.36, -0.42 * s, 0.28, 0.06, 'leaf', '#3f8449', { tag: 'foliage' });
    for (let i = 0; i < 10; i++) b.ball(0.045, 0.045, 0.045, Math.sin(i * 1.9) * 0.55 * s, 0.35 + (i % 4) * 0.1, 0.32 + Math.cos(i * 1.3) * 0.08, 'fabric', o.accent ?? '#e8436a', { seg: 7, tag: 'bloom' });
    b.solid(0.9 * s, 0.7, 0.3, 0, 0, 0.12, { cam: false });
    b.spot({ kind: 'hide', x: 0, y: 0, z: -0.32, yaw: Math.PI / 2, label: 'Behind the hibiscus', hideType: 'behindFurniture' });
  },
  shed(b) {
    b.sbox(1.7, 1.9, 1.3, 0, 0.95, 0, 'wood', '#8fb7ae').box(2, 0.08, 0.95, 0, 2.1, -0.38, 'wood', '#7b4f33', { rx: -0.42 }).box(2, 0.08, 0.95, 0, 2.1, 0.38, 'wood', '#7b4f33', { rx: 0.42 }).box(0.75, 1.6, 0.03, 0, 0.82, 0.66, 'wood', '#f6f4ee').ball(0.03, 0.03, 0.03, 0.28, 0.85, 0.69, 'metal', '#d8b25a');
    b.spot({ kind: 'hide', x: -1.05, y: 0, z: -0.2, yaw: 0, label: 'Beside the shed', hideType: 'behindFurniture' });
  },
  bench(b) {
    b.sbox(1.4, 0.05, 0.4, 0, 0.44, 0, 'wood', WOOD).box(1.4, 0.3, 0.04, 0, 0.74, -0.2, 'wood', WOOD, { rx: -0.12 }).legs(1.4, 0.4, 0.42, 0.06, 'wood', DARKWOOD, false).solid(1.4, 0.4, 0.05, 0, 0.45, -0.2, { cam: false });
    b.spot({ kind: 'humanSit', x: 0.3, y: 0.47, z: 0.05, yaw: 0, label: 'garden bench', use: 'relax' }).spot({ kind: 'sleep', x: -0.35, y: 0.465, z: 0, yaw: 0.6, label: 'Garden bench', comfort: 0.6 });
  },
  pond(b) {
    b.cyl(1.0, 1.0, 0.012, 0, 0.02, 0, 'water', '#4fa9b8', { seg: 40, tag: 'pond' });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; b.ball(0.19, 0.11, 0.16, Math.cos(a) * 1.05, 0.05, Math.sin(a) * 1.05, 'paint', i % 3 ? '#b3ada2' : '#96918a', { ry: a, seg: 14 }); }
    for (const [x, z] of [[0.4, 0.3], [-0.5, 0.1], [0.1, -0.5]]) b.cyl(0.14, 0.14, 0.01, x, 0.032, z, 'leaf', '#4f9a58', { seg: 14 }).ball(0.04, 0.035, 0.04, x + 0.03, 0.055, z, 'fabric', '#f7b7ca', { seg: 8, tag: 'bloom' });
    b.solid(1.4, 0.11, 1.4, 0, 0, 0, { cam: false, see: false });
    b.spot({ kind: 'water', x: 0, y: 0, z: 1.32, yaw: Math.PI, label: 'Fish pond' });
  },
};
