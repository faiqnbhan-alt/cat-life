import { dist2, type World } from './world';
import type { P2 } from '../ai/nav';
import type { NeedId, Spot, V3 } from './types';

/** Glowing paw prints on the floor that lead the player's cat somewhere. */
export interface Guide { at: V3; spot: Spot | null; /** Follows someone who moves. */ who?: { pos: V3 }; trail: P2[]; stand?: P2 | null; next: number; /** The object at the end, when it is one. */ id?: string; /** Laid because the cat needs this. */ need?: NeedId; /** Stop once this returns true. */ until?: () => boolean }
const GAP = 0.34;

/** Where to stand to reach something: beside furniture, never underneath it. */
export function standNear(w: World, at: V3): P2 {
  let best: P2 | null = null, bd = Infinity;
  if (at.y < 0.2) return w.nav.cat.nearest(at.x, at.z) ?? at;
  for (const r of [0.4, 0.5, 0.6, 0.75]) { for (let i = 0; i < 16; i++) { const a = i * 0.3927, x = at.x + Math.sin(a) * r, z = at.z + Math.cos(a) * r; if (!w.nav.cat.ok(x, z) || w.col.ceiling(x, z, 0.05, 0.1) < 9) continue; const d = dist2(w.cat.pos, { x, z }); if (d < bd) { bd = d; best = { x, z }; } } if (best) return best; }
  return w.nav.cat.nearest(at.x, at.z) ?? at;
}
export function guideTo(w: World, at: V3 | null, o: { spot?: Spot; who?: { pos: V3 }; id?: string; need?: NeedId; until?: () => boolean } = {}): void {
  w.guide = at ? { at: { ...at }, spot: o.spot ?? null, who: o.who, id: o.id, need: o.need, until: o.until, trail: [], next: 0 } : null;
}
export function stepGuide(w: World): void {
  const g = w.guide; if (!g) return;
  if (g.until?.()) { w.guide = null; return; }
  if (g.who) g.at = { ...g.who.pos };
  if (w.clock < g.next) return; g.next = w.clock + 0.4;
  const to = g.spot?.catApproach ?? (g.stand ??= g.who ? null : standNear(w, g.at)) ?? g.at, path = w.nav.cat.path(w.cat.pos, to); g.trail = [];
  if (!path || dist2(w.cat.pos, to) < 0.4) return;
  let from: P2 = w.cat.pos, left = GAP;
  for (const p of path) {
    let d = Math.hypot(p.x - from.x, p.z - from.z);
    while (d > left) { from = { x: from.x + ((p.x - from.x) / d) * left, z: from.z + ((p.z - from.z) / d) * left }; if (w.nav.cat.ok(from.x, from.z)) g.trail.push(from); d -= left; left = GAP; if (g.trail.length > 90) return; }
    left -= d; from = p;
  }
}
