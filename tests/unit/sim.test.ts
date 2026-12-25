import { describe, expect, it } from 'vitest';
import { createWorld, run } from './helpers';
import { CAT_IDS, HUMAN_IDS } from '../../src/game/types';

describe('a day in the house with nobody playing', () => {
  const w = createWorld(); const seen: Record<string, number> = {}; const states = { cat: new Set<string>(), human: new Set<string>() };
  for (const k of ['ate', 'drank', 'slept', 'groomed', 'scratched', 'knocked', 'broke', 'played', 'litterUsed', 'messMade', 'messCleaned', 'petted', 'catSocial', 'bowlFilled', 'funnyEvent', 'propTidied', 'furnitureRepaired', 'humanScold', 'rareAnim', 'hid'] as const) w.bus.on(k, () => { seen[k] = (seen[k] ?? 0) + 1; });
  let teleports = 0; const min: Record<string, number> = {}; let maxMess = 0; const ev: Record<string, number> = {}; w.bus.on('funnyEvent', (e) => { ev[e.id] = (ev[e.id] ?? 0) + 1; }); const cleaned: Record<string, number> = {}; w.bus.on('messCleaned', (e) => { cleaned[e.by] = (cleaned[e.by] ?? 0) + 1; });
  const last = new Map<string, { x: number; y: number; z: number }>();
  const stateTime: Record<string, Record<string, number>> = {};
  run(w, 2880, () => {
    for (const a of [...Object.values(w.cats), ...Object.values(w.humans)]) { const p = last.get(a.id); if (p && Math.hypot(a.pos.x - p.x, a.pos.y - p.y, a.pos.z - p.z) > 0.42) teleports++; last.set(a.id, { ...a.pos }); (stateTime[a.id] ??= {})[a.state] = (stateTime[a.id][a.state] ?? 0) + 1 / 30; }
    for (const id of CAT_IDS) { states.cat.add(w.cats[id].state); for (const [n, v] of Object.entries(w.cats[id].needs)) min[`${id}.${n}`] = Math.min(min[`${id}.${n}`] ?? 100, v); }
    for (const id of HUMAN_IDS) states.human.add(w.humans[id].state);
    maxMess = Math.max(maxMess, w.messes.length);
  });
  console.log(JSON.stringify({ seen, ev, cleaned, min: Object.fromEntries(Object.entries(min).map(([k, v]) => [k, Math.round(v)])), maxMess, chaos: Math.round(w.chaos), teleports, stateTime: Object.fromEntries(Object.entries(stateTime).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([a, b]) => [a, Math.round(b)]))])) }, null, 1));
  it('keeps every cat fed, watered and rested', () => { for (const id of CAT_IDS) for (const n of ['hunger', 'thirst', 'energy'] as const) expect(min[`${id}.${n}`], `${id}.${n}`).toBeGreaterThan(2); });
  it('shows every cat and human state', () => { expect([...states.cat].sort()).toEqual(['Drink', 'Eat', 'Explore', 'Follow', 'Groom', 'Hide', 'Idle', 'Interact', 'Jump', 'Play', 'Run', 'Scratch', 'Sleep', 'Toilet', 'Walk']); expect(states.human.size).toBeGreaterThanOrEqual(13); });
  it('makes and cleans messes without the player', () => { expect(cleaned.juwan).toBeGreaterThan(4); expect(maxMess).toBeLessThan(16); });
  it('refills bowls, tidies and repairs', () => { expect(seen.bowlFilled).toBeGreaterThan(1); expect(seen.propTidied).toBeGreaterThan(1); expect(seen.furnitureRepaired).toBeGreaterThan(0); });
  it('never teleports anyone', () => expect(teleports).toBe(0));
});

it('never strands or corrupts anyone over many days', () => {
  for (let k = 0; k < 12; k++) {
    const w = createWorld(); let n = 0; const since: Record<string, [number, number, number]> = {};
    run(w, 2880, () => {
      if (++n % 15) return;
      for (const a of [...Object.values(w.cats), ...Object.values(w.humans)]) if (!Number.isFinite(a.pos.x + a.pos.y + a.pos.z + a.yaw)) throw new Error(`${a.id} has an invalid position`);
      for (const c of Object.values(w.cats)) {
        const p = w.nav.cat.nearest(c.pos.x, c.pos.z, 5); if (!p) throw new Error(`${c.id} is off the map`);
        const far = Math.hypot(p.x - c.pos.x, p.z - c.pos.z) > 0.5 && c.pos.y < 0.1 && !c.action?.spot && !c.arcs.length; const s = since[c.id]; if (!far) delete since[c.id]; else if (!s) since[c.id] = [c.pos.x, c.pos.z, w.clock]; else if (w.clock - s[2] > 30) throw new Error(`${c.id} stranded at ${s[0].toFixed(2)}, ${s[1].toFixed(2)}`);
        for (const q of ['hunger', 'thirst', 'energy'] as const) if (c.needs[q] <= 0) throw new Error(`${c.id} ran out of ${q}`);
      }
    });
  }
}, 200000);
