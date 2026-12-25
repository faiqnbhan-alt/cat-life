import type { V3 } from '../game/types';
import { WALLS } from './layout';

/** Inside doors swing open by themselves when somebody comes near. They are part of the
 *  world, not just the picture, so the camera knows where each leaf is. */
export interface Door { x: number; z: number; mx: number; mz: number; len: number; turn: number; open: number }
export const makeDoors = (): Door[] => WALLS.flatMap((w) => w.open.filter((o) => o.type === 'door').map((o) => {
  const alongX = w.axis === 'x', mid = (o.from + o.to) / 2;
  return { x: alongX ? o.from + 0.03 : w.at, z: alongX ? w.at : o.to - 0.03, mx: alongX ? mid : w.at, mz: alongX ? w.at : mid, len: o.to - o.from - 0.06, turn: alongX ? 0 : Math.PI / 2, open: 0.12 };
}));
export const doorAngle = (d: Door): number => d.turn + d.open * 1.5;

export function stepDoors(doors: Door[], people: { pos: V3 }[], cats: { pos: V3 }[], dt: number): void {
  for (const d of doors) {
    let near = 9;
    for (const a of people) near = Math.min(near, Math.hypot(a.pos.x - d.mx, a.pos.z - d.mz));
    for (const a of cats) near = Math.min(near, Math.hypot(a.pos.x - d.mx, a.pos.z - d.mz) + 0.15);
    d.open += ((near < 1.25 ? 1 : 0.12) - d.open) * Math.min(1, dt * 5);
  }
}
/** Is the leaf between these two points? */
export function doorBlocks(d: Door, a: V3, b: V3): boolean {
  const q = doorAngle(d), ex = Math.cos(q) * d.len, ez = -Math.sin(q) * d.len, rx = b.x - a.x, rz = b.z - a.z, k = rx * ez - rz * ex;
  if (Math.abs(k) < 1e-6) return false;
  const t = ((d.x - a.x) * ez - (d.z - a.z) * ex) / k, u = ((d.x - a.x) * rz - (d.z - a.z) * rx) / k;
  return t > 0 && t < 1 && u > -0.03 && u < 1.03 && a.y + (b.y - a.y) * t < 2.05;
}
/** How close a point is to the leaf, in plan. */
export function doorDistance(d: Door, p: { x: number; z: number }): number {
  const q = doorAngle(d), ex = Math.cos(q), ez = -Math.sin(q), t = Math.max(0, Math.min(d.len, (p.x - d.x) * ex + (p.z - d.z) * ez));
  return Math.hypot(p.x - d.x - ex * t, p.z - d.z - ez * t);
}
