import { describe, expect, it } from 'vitest';
import { World } from '../../src/game/world';
import { COLLECTIBLES, ROOMS, buildHouse, roomAt } from '../../src/environment/layout';
import { PROPS } from '../../src/config/props';
import { CAT_IDS } from '../../src/game/types';

const w = new World();
describe('house', () => {
  it('has all 11 rooms, joined together for cats and people', () => {
    expect(ROOMS).toHaveLength(11);
    for (const kind of ['cat', 'human'] as const) for (const r of ROOMS) {
      const p = w.nav[kind].nearest((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2); expect(p, `${kind} ${r.id}`).toBeTruthy(); expect(roomAt(p!.x, p!.z)).toBe(r.id);
      expect(w.nav[kind].path({ x: -3, z: 3 }, p!), `${kind} path to ${r.id}`).toBeTruthy();
    }
  });
  it('gives every spot a nearby walkable approach', () => {
    for (const s of w.spots) {
      const cat = !['humanSit', 'humanBed', 'stove', 'closet', 'sink'].includes(s.kind);
      const a = cat ? s.catApproach : s.humanApproach; expect(a, s.id).toBeTruthy();
      expect(Math.hypot(a!.x - s.pos.x, a!.z - s.pos.z), s.id).toBeLessThan(1.5);
    }
  });
  it('has every hiding type and at least 10 boxes', () => {
    const hides = w.spots.filter((s) => s.kind === 'hide');
    expect(new Set(hides.map((s) => s.hideType)).size).toBe(7);
    expect(hides.filter((s) => s.hideType === 'box').length).toBeGreaterThanOrEqual(10);
    for (const s of hides) expect(s.humanApproach && Math.hypot(s.humanApproach.x - s.pos.x, s.humanApproach.z - s.pos.z), s.id).toBeLessThan(1.6);
  });
  it('puts an interactive object in every room', () => {
    for (const r of ROOMS) { const n = w.spots.filter((s) => s.room === r.id).length + w.house.props.filter((p) => roomAt(p.x, p.z) === r.id).length; expect(n, r.id).toBeGreaterThan(2); }
  });
  it('rests every prop on something', () => {
    for (const p of buildHouse().props) { expect(PROPS[p.type], p.type).toBeTruthy(); const g = w.col.ground(p.x, p.z, 0.01, p.y + 0.02); expect(Math.abs(g - p.y), `${p.id} at ${p.y}, surface ${g}`).toBeLessThan(0.075); }
  });
  it('does not overlap furniture', () => {
    const by = new Map<string, { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number }[]>();
    for (const b of w.house.boxes) by.set(b.f, [...(by.get(b.f) ?? []), b]);
    const bad: string[] = [], keys = [...by.keys()].filter((k) => k !== 'glass');
    const ok = new Set(['wall', 'fence', 'stove', 'sinkK', 'counterN', 'counterW']);
    keys.forEach((a, i) => keys.slice(i + 1).forEach((b) => { if (ok.has(a) && ok.has(b)) return; for (const p of by.get(a)!) for (const q of by.get(b)!) { const ox = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0), oy = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0), oz = Math.min(p.z1, q.z1) - Math.max(p.z0, q.z0); if (ox > 0.03 && oy > 0.03 && oz > 0.03) { bad.push(`${a}/${b} ${ox.toFixed(2)}x${oy.toFixed(2)}x${oz.toFixed(2)}`); return; } } }));
    expect(bad).toEqual([]);
  });
  it('leaves room to move and to see in every room', () => {
    const tight: string[] = [];
    for (const r of ROOMS) { let n = 0, free = 0; for (let x = r.x0 + 0.1; x < r.x1; x += 0.1) for (let z = r.z0 + 0.1; z < r.z1; z += 0.1) { n++; let d = 9; for (const b of w.col.boxes) if (b.y0 < 1.2) d = Math.min(d, Math.hypot(Math.max(b.x0 - x, x - b.x1, 0), Math.max(b.z0 - z, z - b.z1, 0))); if (d > 0.5) free++; } console.log(`${r.id} ${(100 * free / n).toFixed(0)}%`); if (free / n < (r.id === 'bedroom2' || r.id === 'litter' ? 0.25 : 0.3)) tight.push(`${r.id} ${(100 * free / n).toFixed(0)}%`); }
    expect(tight).toEqual([]);
  });
  it('starts the three cats in different rooms', () => { expect(new Set(CAT_IDS.map((i) => roomAt(w.cats[i].pos.x, w.cats[i].pos.z))).size).toBe(3); });
  it('hides collectibles in reachable places', () => { expect(COLLECTIBLES.length).toBe(12); for (const c of COLLECTIBLES) { const g = w.col.ground(c.x, c.z, 0.05, c.y + 0.02); expect(Math.abs(c.y - g), c.id).toBeLessThan(0.2); if (c.y < 0.3) { const n = w.nav.cat.nearest(c.x, c.z); expect(n && Math.hypot(n.x - c.x, n.z - c.z), c.id).toBeLessThan(0.75); } } });
});
