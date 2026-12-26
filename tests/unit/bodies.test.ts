import { describe, expect, it } from 'vitest';
import { createWorld, run } from './helpers';
import { CATS } from '../../src/config/cats';
import { CAT_IDS, type V3 } from '../../src/game/types';
import type { Cat, World } from '../../src/game/world';
import { roomAt } from '../../src/environment/layout';

/** Where the drawn cat really is, so these tests do not depend on how collision is done. */
const along = (c: Cat, at: number, y: number): V3 => { const s = CATS[c.id].scale; return { x: c.pos.x + Math.sin(c.yaw) * at * s, y: c.pos.y + y * s, z: c.pos.z + Math.cos(c.yaw) * at * s }; };
const nose = (c: Cat): V3 => along(c, 0.325, 0.3), rump = (c: Cat): V3 => along(c, -0.2, 0.21);
const depth = (w: World, p: V3): number => { let d = 0; for (const b of w.col.boxes) d = Math.max(d, Math.min(p.x - b.x0, b.x1 - p.x, p.y - b.y0, b.y1 - p.y, p.z - b.z0, b.z1 - p.z)); return d; };
const spine = (c: Cat): V3[] => [0.24, 0.1, -0.02, -0.14].map((a) => along(c, a, 0.24));
/** How far two drawn bodies sink into each other. */
const overlap = (a: Cat, b: Cat): number => { let o = 0; for (const p of spine(a)) for (const q of spine(b)) if (Math.abs(p.y - q.y) < 0.2) o = Math.max(o, 0.15 - Math.hypot(p.x - q.x, p.z - q.z)); return o; };
const alone = (): World => { const w = createWorld(); w.controlled = true; w.nextEvent = 1e9; w.cats.tom.pos = { x: -8, y: 0, z: 14 }; w.cats.simba.pos = { x: -7, y: 0, z: 14 }; for (const h of Object.values(w.humans)) h.pos = { x: 6, y: 0, z: 12 }; return w; };
const len = (w: World, a: { x: number; z: number }, b: { x: number; z: number }): number => { const p = w.nav.cat.path(a, b); return p ? p.reduce((n, q, i) => n + Math.hypot(q.x - (i ? p[i - 1].x : a.x), q.z - (i ? p[i - 1].z : a.z)), 0) : 99; };
const walk = (w: World, dx: number, dz: number, secs: number): void => { w.input.x = dx; w.input.z = dz; run(w, secs); w.input.x = w.input.z = 0; };

const THINGS: [string, number, number, number, number][] = [
  ['armchair', -3.6, 2.2, 0, -1], ['kitchen counter', -5.2, -6, 0, -1], ['sofa', -6, 1.95, 0, 1], ['sideboard', -1.6, 2.6, 1, 0], ['bath', 1.2, -6.1, -1, 0],
  ['bed', 5.35, -4.4, 0, -1], ['wardrobe', 3.4, 1.85, 1, 0], ['fridge', -4.42, -6.2, 0, -1], ['dresser', 3.6, 4, 1, 0], ['garden fence', -8, 9, -1, 0],
];
describe('cats are as long as they look', () => {
  it.each(THINGS)('keeps the nose out of the %s', (_n, x, z, dx, dz) => {
    const w = alone(), c = w.cat; c.pos = { x, y: 0, z }; c.yaw = Math.atan2(dx, dz); walk(w, dx, dz, 1.6);
    expect(depth(w, nose(c))).toBeLessThan(0.03);
  });
  it.each(THINGS)('keeps the rump out of the %s after turning round', (_n, x, z, dx, dz) => {
    const w = alone(), c = w.cat; c.pos = { x, y: 0, z }; c.yaw = Math.atan2(dx, dz); walk(w, dx, dz, 1.6); walk(w, -dx, -dz, 0.12); run(w, 0.4);
    expect(depth(w, rump(c))).toBeLessThan(0.03);
  });
  it('backs out of a thin wall on its own side', () => { const w = alone(), c = w.cat; c.pos = { x: 2.4, y: 0, z: -0.75 }; c.yaw = Math.PI; run(w, 1); expect(depth(w, nose(c))).toBeLessThan(0.03); expect(c.pos.z).toBeGreaterThan(-0.75); });
  it.each([['coffee table', -4.6, 1.15, -1, 0, 0.4], ['kitchen counter', -5.2, -6.1, 0, -1, 0.8], ['sofa seat', -6, 1.9, 0, 1, 0.4]] as const)('can still jump onto the %s', (_n, x, z, dx, dz, h) => {
    const w = alone(), c = w.cat; c.pos = { x, y: 0, z }; c.yaw = Math.atan2(dx, dz); let top = 0; w.input.x = dx; w.input.z = dz; run(w, 0.25); w.input.jump = true; run(w, 1.1, () => { if (c.grounded) top = Math.max(top, c.pos.y); });
    expect(top).toBeGreaterThan(h);
  });
  it('can still be walked to every spot in the house', () => {
    const w = alone(), c = w.cat, missed: string[] = [];
    for (const s of w.spots.filter((q) => q.catApproach)) {
      const to = s.catApproach!, start = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => w.nav.cat.nearest(to.x + Math.sin(i * 0.785) * 0.9, to.z + Math.cos(i * 0.785) * 0.9)!).filter((p) => roomAt(p.x, p.z) === roomAt(to.x, to.z)).sort((p, q) => len(w, p, to) - len(w, q, to)).at(-1) ?? to; c.action = null; c.arcs = []; c.pos = { x: start.x, y: 0, z: start.z }; c.vy = 0; c.grounded = true;
      const path = w.nav.cat.path(c.pos, to); if (!path) { missed.push(`${s.id} no path`); continue; } let i = 0, t = 0;
      while (i < path.length && t < 20) { const p = path[i], d = Math.hypot(p.x - c.pos.x, p.z - c.pos.z), near = i === path.length - 1 ? 0.5 : 0.24; if (d < near) { i++; continue; } w.input.x = (p.x - c.pos.x) / d; w.input.z = (p.z - c.pos.z) / d; w.input.crouch = true; run(w, 1 / 30); t += 1 / 30; for (const n of Object.values(c.needs)) if (n < 20) c.needs.toilet = c.needs.energy = 90; }
      if (i < path.length) missed.push(s.id);
    }
    expect(missed).toEqual([]);
  }, 60000);
});
describe('cats living together', () => {
  const w = createWorld(); let n = 0, over = 0, deep = 0, pokes = 0, pn = 0, worst = 0;
  for (let k = 0; k < 3; k++) {
    w.resetLife();
    run(w, 700, () => {
      if (Math.round(w.clock * 30) % 6) return; n++;
      const cs = CAT_IDS.map((i) => w.cats[i]); let o = 0; for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (!cs[i].arcs.length && !cs[j].arcs.length) o = Math.max(o, overlap(cs[i], cs[j]));
      if (o > 0.03) over++; if (o > 0.08) deep++; worst = Math.max(worst, o);
      for (const c of cs) if (!c.arcs.length && !(c.action && c.phase !== 'go' && c.action.to) && c.pos.y < 0.1 && w.col.ceiling(c.pos.x, c.pos.z, 0.1, 0.1) > 1) { pn++; // under a bed nobody can see
        if (Math.max(depth(w, nose(c)), depth(w, rump(c))) > 0.04) pokes++; }
    });
  }
  console.log(`overlap ${(100 * over / n).toFixed(2)}%, deep ${(100 * deep / n).toFixed(2)}%, worst ${(worst * 100).toFixed(0)} cm; poking ${(100 * pokes / pn).toFixed(2)}%`);
  it('almost never overlap', () => expect(over / n).toBeLessThan(0.01));
  it('never merge into each other', () => expect(deep / n).toBeLessThan(0.003));
  it('rarely poke into walls or furniture', () => expect(pokes / pn).toBeLessThan(0.01));
});
