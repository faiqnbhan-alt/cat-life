import { createWorld, propImpact, propMoved, step } from '../../src/game/sim';
import type { World } from '../../src/game/world';

/** Stand-in for Rapier: a pushed object on a high surface slides off and lands below. */
export function fakePhysics(w: World): void {
  for (const p of w.props.values()) {
    if (p.reset) { p.reset = false; p.impulses.length = 0; continue; }
    if (!p.impulses.length || p.status === 'carried' || p.status === 'broken') continue;
    const i = p.impulses.reduce((a, b) => ({ x: a.x + b.x, y: 0, z: a.z + b.z }), { x: 0, y: 0, z: 0 }), l = Math.hypot(i.x, i.z) || 1; p.impulses.length = 0;
    const at = w.nav.cat.nearest(p.pos.x + (i.x / l) * 0.5, p.pos.z + (i.z / l) * 0.5); if (!at) continue;
    const drop = p.pos.y; propMoved(w, p, { x: at.x, y: 0.05, z: at.z }, 1); propImpact(w, p, Math.sqrt(2 * 9.81 * Math.max(0.02, drop)));
  }
}
export function run(w: World, seconds: number, each?: (w: World) => void): void {
  const dt = 1 / 30; for (let t = 0; t < seconds; t += dt) { step(w, dt); fakePhysics(w); each?.(w); }
}
export { createWorld };
