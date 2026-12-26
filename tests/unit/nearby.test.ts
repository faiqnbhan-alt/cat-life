import { describe, expect, it } from 'vitest';
import { createWorld } from './helpers';
import { CollisionWorld } from '../../src/physics/collision';
import { resolveBody, tailBlocked } from '../../src/physics/body';
import { cameraSpace, nearSpace, reach, solveCamera } from '../../src/game/cameraMath';

/** The slow and simple way: look at every box, every time. */
class Everything extends CollisionWorld { override near(): typeof this.boxes { return this.boxes; } }
let seed = 7; const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const spot = (): { x: number; y: number; z: number } => ({ x: -9 + rnd() * 18, y: [0, 0, 0.45, 0.8, 1.5][Math.floor(rnd() * 5)], z: -8 + rnd() * 23 });

describe('checking only what is near', () => {
  it('gives the cat exactly the same answers', () => {
    const w = createWorld(), a = w.col, b = new Everything(a.boxes); let looked = 0;
    for (let i = 0; i < 4000; i++) {
      const p = spot(), yaw = rnd() * 6.3, q = { yaw, scale: 1 }, p1 = { ...p }, p2 = { ...p }; looked += a.near(p.x, p.z).length;
      expect(a.ground(p.x, p.z, 0.1, p.y + 0.2)).toBe(b.ground(p.x, p.z, 0.1, p.y + 0.2)); expect(a.ceiling(p.x, p.z, 0.1, p.y + 0.3)).toBe(b.ceiling(p.x, p.z, 0.1, p.y + 0.3));
      const h1 = resolveBody(a, p1, q, 0.34, 0.16), h2 = resolveBody(b, p2, q, 0.34, 0.16); expect(p1).toEqual(p2); expect(h1).toBe(h2); expect(tailBlocked(a, p, q)).toBe(tailBlocked(b, p, q));
    }
    expect(looked / 4000).toBeLessThan(a.boxes.length / 6);
  });
  it('notices when something heavy falls over or is put back', () => { const w = createWorld(), h = w.props.get('heavy.hamper')!, at = { x: h.home.x, y: 0, z: h.home.z }; const n = w.col.near(at.x, at.z).length; w.col.boxes.splice(w.col.boxes.findIndex((b) => b.f === 'heavy.hamper'), 1); w.col.changed(); expect(w.col.near(at.x, at.z).length).toBe(n - 1); });
  it('gives the camera exactly the same answers', () => {
    const w = createWorld(), all = cameraSpace(w.camCol.boxes); let kept = 0;
    for (let i = 0; i < 1500; i++) { const p = spot(), o = { x: p.x, y: p.y + 0.36, z: p.z }, yaw = rnd() * 6.3, pitch = -0.1 + rnd(), want = 0.9 + rnd() * 2.7, q = { indoor: rnd() > 0.3 }, near = nearSpace(all, o, want); kept += near.hard.length + near.soft.length; expect(reach(near, o, yaw, pitch, want, q)).toBe(reach(all, o, yaw, pitch, want, q)); expect(solveCamera(near, o, yaw, pitch, want, q)).toEqual(solveCamera(all, o, yaw, pitch, want, q)); }
    expect(kept / 1500).toBeLessThan((all.hard.length + all.soft.length) / 2);
  });
});
