import { describe, expect, it } from 'vitest';
import { createWorld, run } from './helpers';
import { cameraSpace, coverOf, solveCamera, viewBlocked } from '../../src/game/cameraMath';
import { doorBlocks, type Door } from '../../src/environment/doors';
import { Steer, followYaw } from '../../src/game/follow';
import { ROOMS, roomAt } from '../../src/environment/layout';

const w = createWorld(), space = cameraSpace(w.camCol.boxes);
const inside = (p: { x: number; y: number; z: number }, only?: string): boolean => w.house.boxes.some((b) => (!only || b.f === only) && p.x > b.x0 && p.x < b.x1 && p.y > b.y0 && p.y < b.y1 && p.z > b.z0 && p.z < b.z1);
/** Every place a cat can stand, looked at from all sides. */
const places: { x: number; z: number; yaw: number }[] = [];
for (const r of ROOMS) for (let x = r.x0 + 0.3; x < r.x1; x += 0.45) for (let z = r.z0 + 0.3; z < r.z1; z += 0.45) if (w.nav.cat.ok(x, z)) for (let k = 0; k < 8; k++) places.push({ x, z, yaw: k * 0.785 });
const at = (p: { x: number; z: number; yaw: number }) => { const o = { x: p.x, y: 0.36, z: p.z }, s = solveCamera(space, o, p.yaw, 0.32, 1.95, { indoor: ROOMS.find((r) => r.id === roomAt(p.x, p.z))!.indoor, skip: coverOf(w.camCol.boxes, { x: p.x, y: 0, z: p.z }) }); return { o, s, c: { x: o.x + Math.sin(p.yaw) * Math.cos(s.pitch) * s.dist, y: o.y + Math.sin(s.pitch) * s.dist, z: o.z + Math.cos(p.yaw) * Math.cos(s.pitch) * s.dist } }; };

describe('camera', () => {
  it('is never inside a wall or a piece of furniture', () => { const bad = places.filter((p) => inside(at(p).c)); expect(bad.slice(0, 5)).toEqual([]); });
  it('never has a wall between itself and the cat', () => { const bad = places.filter((p) => { const { o, c } = at(p), d = Math.hypot(c.x - o.x, c.y - o.y, c.z - o.z); return w.col.ray(o, (c.x - o.x) / d, (c.y - o.y) / d, (c.z - o.z) / d, d, (b) => b.f === 'wall') < d - 0.001; }); expect(bad.slice(0, 5)).toEqual([]); });
  it('keeps a comfortable distance even in tight corners', () => { const near = places.filter((p) => at(p).s.dist < 0.7).length / places.length, cosy = places.filter((p) => at(p).s.dist < 1).length / places.length; console.log(`closer than 0.7 m: ${(near * 100).toFixed(1)}%, closer than 1 m: ${(cosy * 100).toFixed(1)}%`); expect(near).toBeLessThan(0.02); });
  it('stays level in open space', () => { expect(at({ x: -2, z: 9, yaw: 0 }).s.pitch).toBeCloseTo(0.32); expect(at({ x: -2, z: 9, yaw: 0 }).s.dist).toBeCloseTo(1.95); });
  it('notices when furniture hides the cat', () => { expect(viewBlocked(w.camCol.boxes, { x: -6, y: 1, z: 4.6 }, [{ x: -6, y: 0.25, z: 2 }])).toBeGreaterThan(0); expect(viewBlocked(w.camCol.boxes, { x: -3, y: 1, z: 4.6 }, [{ x: -3, y: 0.25, z: 3 }])).toBe(0); });
});
describe('doors', () => {
  it('open for a cat and close behind it', () => {
    const v = createWorld(); v.controlled = true; for (const h of Object.values(v.humans)) h.pos = { x: 0, y: 0, z: 13 }; for (const c of ['tom', 'simba'] as const) v.cats[c].pos = { x: -7, y: 0, z: 13 };
    const d = v.doors.find((q: Door) => Math.abs(q.mx - 0.75) < 0.1)!; v.cat.pos = { x: 0.75, y: 0, z: -0.4 }; run(v, 1.2); expect(d.open).toBeGreaterThan(0.8); v.cat.pos = { x: -5, y: 0, z: 4 }; run(v, 1.5); expect(d.open).toBeLessThan(0.3);
  });
  it('report when their leaf hides the cat', () => {
    const d = { ...w.doors.find((q: Door) => Math.abs(q.mx - 0.75) < 0.1)!, open: 0 }; expect(doorBlocks(d, { x: 0.75, y: 1, z: 0.5 }, { x: 0.75, y: 0.3, z: -1.6 })).toBe(true); expect(doorBlocks(d, { x: 0.75, y: 1, z: 0.5 }, { x: 0.75, y: 0.3, z: -0.5 })).toBe(false);
  });
});
describe('automatic follow', () => {
  const turn = (from: number, cat: number, o: { idle?: number; speed?: number; keys?: boolean }, secs = 2): number => { let y = from; for (let t = 0; t < secs; t += 1 / 60) y = followYaw(y, cat, { idle: (o.idle ?? 5) + t, speed: o.speed ?? 1.4, keys: o.keys ?? true, calm: false }, 1 / 60); return Math.abs(Math.atan2(Math.sin(cat + Math.PI - y), Math.cos(cat + Math.PI - y))); };
  it('drifts behind a walking cat', () => expect(turn(1.5, 0, {})).toBeLessThan(0.25));
  it('comes round even when the cat walks towards it', () => expect(turn(0.2, 0, {}, 3)).toBeLessThan(0.4));
  it('leaves the camera alone just after the mouse moved', () => expect(turn(1.5, 0, { idle: 0 }, 0.8)).toBeCloseTo(Math.PI - 1.5, 1));
  it('leaves the camera alone when the cat stands still', () => expect(turn(1.5, 0, { speed: 0 })).toBeCloseTo(Math.PI - 1.5, 3));
  it('does not spin a joystick player who walks towards the screen', () => expect(turn(0.2, 0, { keys: false })).toBeCloseTo(Math.PI - 0.2, 3));
  it('keeps a cat that walks towards the screen going straight while the camera swings round', () => {
    const s = new Steer(); let yaw = 0; const first = s.move(0, -1, yaw, 'S'); for (let i = 0; i < 200; i++) { yaw += 0.015; const m = s.move(0, -1, yaw, 'S'); expect(m.x).toBeCloseTo(first.x); expect(m.z).toBeCloseTo(first.z); }
    s.move(0, 0, yaw, ''); const again = s.move(0, -1, yaw, 'S'); expect(again.z * first.z).toBeLessThan(-0.5);
  });
  it('steers with the camera for every other key', () => { const s = new Steer(); s.move(1, 1, 0, 'WD'); const a = s.move(1, 1, 1, 'WD'), b = new Steer().move(1, 1, 1, 'WD'); expect(a.x).toBeCloseTo(b.x); expect(a.z).toBeCloseTo(b.z); });
  it('lets the mouse steer a held key', () => { const s = new Steer(); const a = s.move(0, -1, 0, 'S'); s.look(-Math.PI / 2); const b = s.move(0, -1, -Math.PI / 2, 'S'); expect(a.x * b.x + a.z * b.z).toBeCloseTo(0); });
});
