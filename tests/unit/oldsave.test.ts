import { describe, expect, it } from 'vitest';
import { createWorld, run } from './helpers';
import { restore, validate } from '../../src/save/save';
import { PROPS } from '../../src/config/props';
import old from '../fixtures/save-v1.json';

/** A save made by the first public version, before rooms were rearranged. Every surface is
 *  scratched, every object nudged, and there is a mess in each room. */
const load = () => { const d = validate(structuredClone(old)); if (!d) throw new Error('not accepted'); const w = createWorld(); restore(w, d); return { w, d }; };

describe('a save from the first version', () => {
  it('is accepted, with its progress', () => { const { w } = load(); expect(w.progress.level).toBe(7); expect(w.progress.exp).toBe(33); expect(w.minutes).toBeGreaterThan(480); });
  it('keeps claw marks on the furniture they belong to', () => {
    const { w } = load(), astray: string[] = []; let n = 0;
    for (const [f, l] of Object.entries(w.scars)) for (const s of l) { n++; if (!w.spots.some((q) => q.kind === 'scratch' && q.furniture === f && Math.hypot(q.pos.x - s.x, q.pos.z - s.z) < 0.3)) astray.push(f); }
    expect(astray).toEqual([]); expect(n).toBeGreaterThan(8);
  });
  it('leaves nothing stuck inside the furniture', () => { const { w } = load(), stuck = [...w.props.values()].filter((p) => p.status === 'displaced' && w.house.boxes.some((b) => p.pos.x > b.x0 && p.pos.x < b.x1 && p.pos.z > b.z0 && p.pos.z < b.z1 && p.pos.y > b.y0 && p.pos.y < b.y1 - 0.01)).map((p) => p.id); expect(stuck).toEqual([]); });
  it('leaves nothing hanging in the air', () => { const { w } = load(), up = [...w.props.values()].filter((p) => { if (p.status !== 'displaced') return false; const d = PROPS[p.type], low = p.pos.y - (d.shape === 'ball' ? d.size[0] : d.size[1]); return low - w.col.ground(p.pos.x, p.pos.z, 0.03, low + 0.1) > 0.15; }).map((p) => p.id); expect(up).toEqual([]); });
  it('puts every mess where Juwan can reach it', () => { const { w } = load(); expect(w.messes.length).toBeGreaterThan(8); expect(w.messes.filter((m) => { const n = w.nav.human.nearest(m.x, m.z); return !n || Math.hypot(n.x - m.x, n.z - m.z) > 0.35; }).map((m) => [m.x, m.z])).toEqual([]); });
  it('carries on for a minute', () => { const { w } = load(); run(w, 60); expect(Object.values(w.cats).every((c) => Number.isFinite(c.pos.x + c.pos.y + c.pos.z))).toBe(true); });
});
