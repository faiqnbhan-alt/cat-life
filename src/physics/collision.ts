import { MOVE } from '../config/balance';
import type { Box } from '../environment/builder';
import type { V3 } from '../game/types';
import { resolveBody, type Pose } from './body';

/** How far around its square a list of nearby boxes reaches. No circle asked about is wider. */
const REACH = 0.5;
/** Collision for characters against the house. Loose objects are simulated by Rapier. */
export class CollisionWorld {
  private cells = new Map<number, Box[]>();
  constructor(readonly boxes: Box[]) {}

  /** The boxes within half a metre of a point, in the same order as `boxes`. Worked out once
   *  per square metre of floor, because a cat asks many times in every step. */
  near(x: number, z: number): Box[] {
    const i = Math.floor(x), k = Math.floor(z), key = i * 4096 + k; let l = this.cells.get(key);
    if (!l) { l = this.boxes.filter((b) => b.x1 >= i - REACH && b.x0 <= i + 1 + REACH && b.z1 >= k - REACH && b.z0 <= k + 1 + REACH); this.cells.set(key, l); }
    return l;
  }
  /** Call after adding a box or taking one away. */
  changed(): void { this.cells.clear(); }

  /** Highest surface under a circle that is at most `maxY`. The floor is 0. */
  ground(x: number, z: number, r: number, maxY: number): number {
    let g = 0;
    for (const b of this.near(x, z)) if (b.y1 <= maxY && b.y1 > g && x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) g = b.y1;
    return g;
  }
  ceiling(x: number, z: number, r: number, minY: number): number {
    let c = Infinity;
    for (const b of this.near(x, z)) if (b.y0 >= minY && b.y0 < c && x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) c = b.y0;
    return c;
  }
  /** Push a vertical cylinder out of every solid it overlaps. Returns what was hit. */
  resolve(p: V3, r: number, h: number, step: number): Box | null {
    let hit: Box | null = null, list = this.near(p.x, p.z); const ox = p.x, oz = p.z, safe = REACH - r;
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (b.y1 <= p.y + step || b.y0 >= p.y + h) continue;
        const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1));
        const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
        else {
          const l = p.x - b.x0 + r, q = b.x1 - p.x + r, n = p.z - b.z0 + r, s = b.z1 - p.z + r, m = Math.min(l, q, n, s);
          if (m === l) p.x -= l; else if (m === q) p.x += q; else if (m === n) p.z -= n; else p.z += s;
        }
        moved = true; hit = b;
        // Pushed out of the square it started in: carry on with every box.
        if (list !== this.boxes && (Math.abs(p.x - ox) > safe || Math.abs(p.z - oz) > safe)) { list = this.boxes; i = list.indexOf(b); }
      }
      if (!moved) break;
    }
    return hit;
  }
  /** Distance along a ray to the first box passing `filter`, or `max`. */
  ray(o: V3, dx: number, dy: number, dz: number, max: number, filter: (b: Box) => boolean): number {
    let best = max;
    for (const b of this.boxes) {
      if (!filter(b)) continue;
      let t0 = 0, t1 = best;
      const s = (p: number, d: number, a: number, c: number): boolean => {
        if (Math.abs(d) < 1e-8) return p >= a && p <= c;
        let u = (a - p) / d, v = (c - p) / d; if (u > v) { const t = u; u = v; v = t; }
        if (u > t0) t0 = u; if (v < t1) t1 = v; return t0 <= t1;
      };
      if (s(o.x, dx, b.x0, b.x1) && s(o.y, dy, b.y0, b.y1) && s(o.z, dz, b.z0, b.z1) && t0 < best) best = t0;
    }
    return best;
  }
  canSee(a: V3, b: V3): boolean {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz);
    if (d < 0.05) return true;
    return this.ray(a, dx / d, dy / d, dz / d, d, (x) => x.see) >= d - 0.02;
  }
}

export interface Mover { pos: V3; vy: number; grounded: boolean; crouch: boolean }
/** Moves a cat by a horizontal step with gravity, steps, ledges and ceilings. */
export function moveCat(w: CollisionWorld, m: Mover, dx: number, dz: number, dt: number, pushing: boolean, body?: Pose): { landed: number; hit: Box | null } {
  const r = MOVE.radius, h = m.crouch ? MOVE.crouchHeight : MOVE.height;
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.06));
  let hit: Box | null = null;
  for (let i = 0; i < n; i++) { m.pos.x += dx / n; m.pos.z += dz / n; hit = (body ? resolveBody(w, m.pos, body, h, MOVE.step, !m.grounded) : w.resolve(m.pos, r, h, MOVE.step)) ?? hit; }
  let landed = 0;
  if (!m.grounded || m.vy > 0) {
    m.vy -= MOVE.gravity * dt;
    const ny = m.pos.y + m.vy * dt;
    if (m.vy > 0) {
      const c = w.ceiling(m.pos.x, m.pos.z, r * 0.8, m.pos.y + h - 0.02);
      if (ny + h > c) { m.pos.y = Math.max(m.pos.y, c - h); m.vy = 0; } else m.pos.y = ny;
      m.grounded = false;
    } else {
      // Scramble up a ledge that is just out of reach.
      if (pushing && hit && hit.y1 - m.pos.y > 0 && hit.y1 - m.pos.y < MOVE.mantle && m.vy > -3) { m.vy = Math.sqrt(2 * MOVE.gravity * (hit.y1 - m.pos.y + 0.05)); return { landed: 0, hit }; }
      const g = w.ground(m.pos.x, m.pos.z, r * 0.6, m.pos.y + MOVE.step);
      if (ny <= g) { landed = -m.vy; m.pos.y = g; m.vy = 0; m.grounded = true; } else m.pos.y = ny;
    }
  } else {
    const g = w.ground(m.pos.x, m.pos.z, r * 0.6, m.pos.y + MOVE.step);
    if (g < m.pos.y - 0.14) { m.grounded = false; m.vy = 0; } else m.pos.y = g;
  }
  return { landed, hit };
}
