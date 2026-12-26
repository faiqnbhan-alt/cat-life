import type { Box } from '../environment/builder';
import type { V3 } from './types';

/** Where the third-person camera may go. Pure geometry, so it can be tested everywhere a
 *  cat can stand. Walls and tall cupboards stop the camera. Sofas, tables and
 *  boxes do not: it only has to avoid ending up inside them, and the picture shows the cat
 *  through whatever is left in the way. */
export interface CameraSpace { hard: Box[]; soft: Box[] }
export function cameraSpace(boxes: Box[]): CameraSpace {
  const hard: Box[] = [], soft: Box[] = [];
  for (const b of boxes) {
    if (b.y1 < 0.15) continue;
    (b.f === 'wall' || b.f === 'glass' || b.f === 'fence' || (b.cam && b.y1 > 1.25 && !b.f.startsWith('curtain')) ? hard : soft).push(b);
  }
  return { hard, soft };
}
/** Only what the camera could touch within `want` metres of the cat. */
export function nearSpace(s: CameraSpace, o: V3, want: number): CameraSpace {
  const m = want + 0.3, f = (b: Box): boolean => b.x0 < o.x + m && b.x1 > o.x - m && b.z0 < o.z + m && b.z1 > o.z - m;
  return { hard: s.hard.filter(f), soft: s.soft.filter(f) };
}
/** Distance along a unit ray to a box grown by `pad`, or Infinity. Starting inside the grown
 *  box is fine as long as the ray leaves without touching the real one. */
function hitBox(b: Box, o: V3, d: V3, pad: number): number {
  const gap = Math.max(b.x0 - o.x, o.x - b.x1, b.y0 - o.y, o.y - b.y1, b.z0 - o.z, o.z - b.z1), g = Math.min(pad, Math.max(0, gap * 0.55));
  let t0 = 0, t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    const p = i === 0 ? o.x : i === 1 ? o.y : o.z, v = i === 0 ? d.x : i === 1 ? d.y : d.z, a = (i === 0 ? b.x0 : i === 1 ? b.y0 : b.z0) - g, c = (i === 0 ? b.x1 : i === 1 ? b.y1 : b.z1) + g;
    if (Math.abs(v) < 1e-8) { if (p < a || p > c) return Infinity; continue; }
    let u = (a - p) / v, w = (c - p) / v; if (u > w) { const t = u; u = w; w = t; }
    if (u > t0) t0 = u; if (w < t1) t1 = w; if (t0 > t1) return Infinity;
  }
  return t0;
}
const PAD = 0.1, TOP = 2.44, STEEP = 1.5;
export interface SolveOptions { indoor: boolean; /** Furniture the cat is in, on or under. */ skip?: Set<string> }
/** The furniture a cat is under, in or on, so the camera does not treat it as a wall. */
export function coverOf(boxes: Box[], p: V3): Set<string> {
  const out = new Set<string>();
  for (const b of boxes) if (p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1 && b.y1 > 0.15 && b.f !== 'wall' && b.f !== 'glass' && b.f !== 'fence') out.add(b.f);
  return out;
}
/** How far the camera can back away in one direction. */
export function reach(s: CameraSpace, o: V3, yaw: number, pitch: number, want: number, q: SolveOptions): number {
  const c = Math.cos(pitch), d = { x: Math.sin(yaw) * c, y: Math.sin(pitch), z: Math.cos(yaw) * c }; let free = want;
  if (q.indoor && d.y > 0.01) free = Math.min(free, (TOP - o.y) / d.y);
  if (d.y < -0.01) free = Math.min(free, (o.y - 0.12) / -d.y);
  const near: Box[] = [];
  for (const b of s.hard) { if (q.skip?.has(b.f)) { near.push(b); continue; } const t = hitBox(b, o, d, PAD); if (t < free) free = t; }
  // Step in front of anything small the camera would sit inside.
  for (let i = 0; i < 9; i++) {
    let moved = false; const x = o.x + d.x * free, y = o.y + d.y * free, z = o.z + d.z * free;
    for (const b of near.length ? [...near, ...s.soft] : s.soft) if (x > b.x0 - 0.07 && x < b.x1 + 0.07 && y > b.y0 - 0.07 && y < b.y1 + 0.07 && z > b.z0 - 0.07 && z < b.z1 + 0.07) { const t = hitBox(b, o, d, 0.08); if (t < free - 0.01) { free = Math.max(0.05, t - 0.01); moved = true; } }
    if (!moved) break;
  }
  return free;
}
/** Chooses a pitch and distance. With no room behind, the camera climbs and looks down
 *  rather than pressing its nose against the cat. */
export function solveCamera(s: CameraSpace, o: V3, yaw: number, pitch: number, want: number, q: SolveOptions): { pitch: number; dist: number } {
  let best = { pitch, dist: reach(s, o, yaw, pitch, want, q) }, bc = cost(best.dist, want, 0);
  if (best.dist >= Math.min(want, 1.35)) return best;
  for (let i = 1; i <= 12; i++) { const p = pitch + ((STEEP - pitch) * i) / 12, dist = reach(s, o, yaw, p, want, q), c = cost(dist, want, p - pitch); if (c < bc - 0.01) { bc = c; best = { pitch: p, dist }; } }
  return best;
}
const cost = (d: number, want: number, lift: number): number => (want - d) * 0.14 + Math.max(0, 1.15 - d) * 1.7 + lift * 0.4;

/** Share of the cat, from 0 to 1, that something stands in front of. */
export function viewBlocked(boxes: Box[], from: V3, points: V3[], skip?: Set<string>): number {
  let n = 0;
  for (const p of points) {
    const dx = p.x - from.x, dy = p.y - from.y, dz = p.z - from.z, l = Math.hypot(dx, dy, dz), d = { x: dx / l, y: dy / l, z: dz / l };
    const x0 = Math.min(from.x, p.x), x1 = Math.max(from.x, p.x), z0 = Math.min(from.z, p.z), z1 = Math.max(from.z, p.z);
    if (boxes.some((b) => b.x0 <= x1 && b.x1 >= x0 && b.z0 <= z1 && b.z1 >= z0 && b.f !== 'glass' && b.f !== 'fence' && !skip?.has(b.f) && hitBox(b, from, d, 0) < l - 0.1)) n++;
  }
  return points.length ? n / points.length : 0;
}
/** The camera's smoothed position lags a little behind the cat. This pulls it back to the
 *  cat's side of any wall. */
export function clipTo(s: CameraSpace, o: V3, to: V3, q: SolveOptions): V3 {
  const dx = to.x - o.x, dy = to.y - o.y, dz = to.z - o.z, l = Math.hypot(dx, dy, dz); if (l < 1e-4) return to;
  const d = { x: dx / l, y: dy / l, z: dz / l }; let free = l;
  for (const b of s.hard) if (!q.skip?.has(b.f)) free = Math.min(free, hitBox(b, o, d, 0.06));
  return { x: o.x + d.x * free, y: o.y + d.y * free, z: o.z + d.z * free };
}
