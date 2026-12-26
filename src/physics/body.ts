import { MOVE } from '../config/balance';
import { CATS } from '../config/cats';
import type { CatId, V3 } from '../game/types';
import type { Box } from '../environment/builder';
import type { CollisionWorld } from './collision';

/** A cat is about 60 cm long, so one circle in the middle is not enough. These follow the
 *  drawn body: head and shoulders in front, hips behind. Distances grow with the cat. */
export const HEAD = { at: 0.245, r: 0.085 }, HIPS = { at: -0.13, r: 0.085 };
const MIDDLE = { at: 0.06, r: 0.09 };
/** Anything lower than this passes under the chin. */
const CHIN = 0.2;
export interface Pose { yaw: number; scale: number }
export const poseOf = (c: { id: CatId; yaw: number }): Pose => ({ yaw: c.yaw, scale: CATS[c.id].scale });
export const partAt = (p: V3, q: Pose, at: number): V3 => ({ x: p.x + Math.sin(q.yaw) * at * q.scale, y: p.y, z: p.z + Math.cos(q.yaw) * at * q.scale });

interface Push { x: number; z: number; d: number }
/** Deepest push needed to free one circle, or null when it is clear. */
function push(w: CollisionWorld, x: number, z: number, r: number, y0: number, y1: number, mid?: { x: number; z: number }): Push | null {
  let best: Push | null = null;
  for (const b of w.near(x, z)) {
    if (b.y1 <= y0 || b.y0 >= y1 || x + r <= b.x0 || x - r >= b.x1 || z + r <= b.z0 || z - r >= b.z1) continue;
    const cx = Math.max(b.x0, Math.min(x, b.x1)), cz = Math.max(b.z0, Math.min(z, b.z1)), dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz);
    if (l >= r) continue;
    let px = 0, pz = 0, d = r - l;
    if (l > 1e-5) { px = (dx / l) * d; pz = (dz / l) * d; }
    else {
      // Straight inside. Leave on the side the rest of the cat is on, not through the wall.
      let e = x - b.x0 + r, q = b.x1 - x + r, n = z - b.z0 + r, s = b.z1 - z + r;
      if (mid && (mid.x < b.x0 || mid.x > b.x1 || mid.z < b.z0 || mid.z > b.z1)) { if (mid.x >= b.x0) e = Infinity; if (mid.x <= b.x1) q = Infinity; if (mid.z >= b.z0) n = Infinity; if (mid.z <= b.z1) s = Infinity; }
      d = Math.min(e, q, n, s);
      if (d === e) px = -d; else if (d === q) px = d; else if (d === n) pz = -d; else pz = d;
    }
    if (!best || d > best.d) best = { x: px, z: pz, d };
  }
  return best;
}
const pushPart = (w: CollisionWorld, p: V3, q: Pose, part: { at: number; r: number }, h: number): Push | null => {
  const o = partAt(p, q, part.at); return push(w, o.x, o.z, part.r * q.scale, p.y + CHIN, p.y + Math.max(h, CHIN + 0.05), p);
};

/** How far the head or hips are inside something solid. */
export function bodyDepth(w: CollisionWorld, p: V3, q: Pose, h: number = MOVE.height): number {
  return Math.max(pushPart(w, p, q, HEAD, h)?.d ?? 0, pushPart(w, p, q, HIPS, h)?.d ?? 0);
}

/** Moves a cat until its whole body is clear. Where it cannot fit, only the middle counts,
 *  so nobody is ever stuck. Returns what the middle ran into, for climbing. */
export function resolveBody(w: CollisionWorld, p: V3, q: Pose, h: number, step: number, airborne = false): Box | null {
  const hit = w.resolve(p, MOVE.radius, h, step), mid = { x: p.x, z: p.z }, up = p.y > 0.1;
  const under = (): number => w.ground(p.x, p.z, MOVE.radius * 0.6, p.y + step), floor = up ? under() : 0;
  if (airborne) return hit; // In the air a cat tucks in, so it can land on small perches.
  for (let i = 0; i < 5; i++) {
    let moved = false;
    for (const part of [HEAD, HIPS]) { const s = pushPart(w, p, q, part, h); if (s) { p.x += s.x; p.z += s.z; moved = true; } }
    if (!moved) break;
    w.resolve(p, MOVE.radius, h, step);
  }
  // Never push a cat off a shelf, or out of a box it chose to squeeze into.
  if ((up && under() < floor - 0.1) || bodyDepth(w, p, q, h) > 0.03 || Math.hypot(p.x - mid.x, p.z - mid.z) > 0.5) { p.x = mid.x; p.z = mid.z; }
  return hit;
}

/** The nearest direction in which the cat fits where it stands. Cats that steer themselves
 *  turn along a wall, the way real cats do. */
export function fitYaw(w: CollisionWorld, p: V3, yaw: number, scale: number, h: number = MOVE.height): number {
  if (bodyDepth(w, p, { yaw, scale }, h) < 0.02) return yaw;
  let best = yaw, bd = Infinity;
  for (let i = 1; i <= 12; i++) for (const s of [1, -1]) {
    const y = yaw + s * i * 0.262, d = bodyDepth(w, p, { yaw: y, scale }, h);
    if (d < 0.02) return y; if (d < bd) { bd = d; best = y; }
  }
  return best;
}

/** The push that takes body a out of body b, or null when they do not touch. */
export function bodiesApart(a: V3, qa: Pose, b: V3, qb: Pose): { x: number; z: number } | null {
  if (Math.abs(a.y - b.y) > 0.28) return null;
  let best: { x: number; z: number } | null = null, bd = 0;
  for (const i of [HEAD, MIDDLE, HIPS]) for (const j of [HEAD, MIDDLE, HIPS]) {
    const u = partAt(a, qa, i.at), v = partAt(b, qb, j.at), dx = u.x - v.x, dz = u.z - v.z, l = Math.hypot(dx, dz), d = i.r * qa.scale + j.r * qb.scale - l;
    if (d <= bd) continue; bd = d; best = l > 1e-4 ? { x: (dx / l) * d, z: (dz / l) * d } : { x: d, z: 0 };
  }
  return best;
}
/** The push that takes a cat out of a standing person's legs. */
export function legsApart(p: V3, q: Pose, h: { x: number; z: number }, r: number): { x: number; z: number } | null {
  let best: { x: number; z: number } | null = null, bd = 0;
  for (const i of [HEAD, MIDDLE, HIPS]) { const u = partAt(p, q, i.at), dx = u.x - h.x, dz = u.z - h.z, l = Math.hypot(dx, dz), d = i.r * q.scale + r - l; if (d > bd && l > 1e-4) { bd = d; best = { x: (dx / l) * d, z: (dz / l) * d }; } }
  return best;
}

/** Room for the tail: 0 when free, up to 1 when something is right behind. */
export function tailBlocked(w: CollisionWorld, p: V3, q: Pose): number {
  for (const [at, v] of [[-0.27, 1], [-0.36, 0.8], [-0.46, 0.55]]) { const o = partAt(p, q, at); if (push(w, o.x, o.z, 0.03, p.y + 0.2, p.y + 0.42)) return v; }
  return 0;
}
