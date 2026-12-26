import { describe, expect, it } from 'vitest';
import { createWorld, run } from './helpers';
import { interactions } from '../../src/interactions/prompts';
import { setAction } from '../../src/interactions/catActions';
import { switchCat } from '../../src/game/sim';
import { bodyDepth, poseOf } from '../../src/physics/body';
import { GAPS, HEAVY, HIGH, SKILLS } from '../../src/config/skills';
import { ACHIEVEMENTS } from '../../src/achievements/achievements';
import { count, size } from '../../src/progression/progress';
import { fireEvent } from '../../src/game/randomEvents';
import { CAT_IDS, NEED_IDS, type CatId } from '../../src/game/types';
import type { World } from '../../src/game/world';

const play = (id: CatId): World => { const w = createWorld(); w.controlled = true; w.nextEvent = 1e9; if (id !== 'bella') switchCat(w, id); for (const n of NEED_IDS) w.cat.needs[n] = 80; for (const o of CAT_IDS) if (o !== id) w.cats[o].pos = { x: -7, y: 0, z: 13 }; return w; };
const offer = (w: World, id: string) => interactions(w).find((i) => i.id === id);
const stand = (w: World, x: number, z: number, at: { x: number; z: number }): void => { setAction(w, w.cat, null); w.cat.pos = { x, y: 0, z }; w.cat.yaw = Math.atan2(at.x - x, at.z - z); };

it('gives every cat a skill of its own', () => { expect(new Set(CAT_IDS.map((c) => SKILLS[c].text)).size).toBe(3); for (const l of [GAPS, HEAVY, HIGH]) expect(l.length).toBeGreaterThanOrEqual(3); });

describe('Bella slips through gaps', () => {
  it.each(GAPS.flatMap((g) => [0, 1].map((s) => [g.id, s] as const)))('%s from side %i', (id, s) => {
    const w = play('bella'), g = GAPS.find((q) => q.id === id)!, a = g.sides[s], b = g.sides[1 - s]; expect(w.nav.cat.ok(a.x, a.z)).toBe(true); stand(w, a.x, a.z, b);
    const o = offer(w, id)!; expect(o.label).toMatch(/squeeze/i); setAction(w, w.cat, o.make()); run(w, 3);
    expect((w.cat.pos.x - g.at.x) * Math.sign(b.x - g.at.x)).toBeGreaterThan(0.33); expect(Math.abs(w.cat.pos.z - g.at.z)).toBeLessThan(0.2); expect(w.nav.cat.ok(w.cat.pos.x, w.cat.pos.z)).toBe(true); expect(w.cat.crouch).toBe(false); expect(w.progress.sets.skills).toContain(id);
  });
  it('is too narrow for the others, and says who fits', () => {
    for (const id of ['tom', 'simba'] as const) { const w = play(id), g = GAPS[0], said: string[] = []; w.bus.on('notice', (e) => said.push(e.text)); stand(w, g.sides[0].x, g.sides[0].z, g.sides[1]); const o = offer(w, g.id)!; expect(o.label).toMatch(/narrow/i); setAction(w, w.cat, o.make()); run(w, 2.5); expect(Math.hypot(w.cat.pos.x - g.sides[0].x, w.cat.pos.z - g.sides[0].z)).toBeLessThan(0.3); expect(said.join()).toMatch(/Bella/); expect(w.progress.sets.skills ?? []).toHaveLength(0); }
  });
});
describe('Tom topples heavy things', () => {
  it.each(HEAVY.map((h) => h.id))('%s', (id) => {
    const w = play('tom'), p = w.props.get(id)!, at = w.nav.cat.nearest(p.pos.x, p.pos.z)!; run(w, 0.1); stand(w, at.x, at.z, p.pos); expect(Math.hypot(at.x - p.pos.x, at.z - p.pos.z)).toBeLessThan(0.6);
    const o = offer(w, id)!; expect(o.label).toMatch(/push/i); setAction(w, w.cat, o.make()); run(w, 4); expect(p.status).not.toBe('home'); expect(w.messes.length + count(w.progress, 'juwanCleaned')).toBeGreaterThan(0); expect(w.progress.sets.skills).toContain(id);
  });
  it('is too heavy for the others', () => { const w = play('bella'), p = w.props.get(HEAVY[0].id)!, at = w.nav.cat.nearest(p.pos.x, p.pos.z)!; stand(w, at.x, at.z, p.pos); const o = offer(w, p.id)!; expect(o.label).toMatch(/heavy/i); setAction(w, w.cat, o.make()); run(w, 3); expect(p.status).toBe('home'); });
  it('stands solid until it falls, and again once somebody has put it back', () => {
    const w = play('tom'), p = w.props.get(HEAVY[0].id)!; run(w, 0.1); const inside = (): number => bodyDepth(w.col, { x: p.home.x, y: 0, z: p.home.z }, poseOf(w.cat)), n = w.col.boxes.length; expect(inside()).toBeGreaterThan(0.05);
    p.status = 'displaced'; run(w, 0.1); expect(w.col.boxes.length).toBe(n - 1); w.humans.juwan.task = null; p.status = 'home'; run(w, 0.1); expect(w.col.boxes.length).toBe(n);
  });
  it('happens by itself now and then', () => { const w = play('bella'); w.cats.tom.pos = { x: -3, y: 0, z: 3 }; w.cats.tom.needs.toilet = 90; setAction(w, w.cats.tom, null); expect(fireEvent(w, 'tomLean')).toBe(true); run(w, 30); expect(HEAVY.some((h) => w.props.get(h.id)!.status !== 'home') || w.messes.length > 0 || count(w.progress, 'juwanCleanedOther') > 0).toBe(true); });
});
describe('Simba reaches high shelves', () => {
  /** Tries to get up from everywhere around, walking and running. */
  const tries = (w: World, s: (typeof HIGH)[number]): boolean => {
    const c = w.cat; for (let i = 0; i < 14; i++) for (const r of [0.45, 0.75, 1.1]) for (const go of [false, true]) {
      const a = i * 0.449, x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r; if (!w.nav.cat.ok(x, z)) continue; stand(w, x, z, s); c.vy = 0; c.grounded = true; c.speed = 0;
      w.input.x = Math.sin(c.yaw); w.input.z = Math.cos(c.yaw); w.input.run = go; w.input.jump = true; run(w, 1.1, () => { if (Math.hypot(s.x - c.pos.x, s.z - c.pos.z) < 0.08) w.input.x = w.input.z = 0; }); w.input.x = w.input.z = 0; w.input.run = false; run(w, 0.3); if (c.grounded && c.pos.y > 1.4) return true;
    } return false;
  };
  it.each(HIGH.map((h) => h.id))('%s', (id) => {
    const s = HIGH.find((h) => h.id === id)!, w = play('simba'); expect(tries(w, s)).toBe(true); run(w, 0.3); expect(w.progress.sets.skills).toContain(id);
    for (const o of ['bella', 'tom'] as const) expect(tries(play(o), s), o).toBe(false);
  });
  it('is open to anybody who has learned Spring paws', () => { const w = play('bella'); w.progress.unlocked.push('perkSpring'); expect(HIGH.every((s) => tries(w, s))).toBe(true); });
});
it('pays the first time only, and rewards finding all of them', () => {
  const w = play('bella'), all = [...GAPS, ...HEAVY, ...HIGH].map((x) => x.id), a = w.progress.totalExp; w.bus.emit('skill', { cat: 'bella', player: true, id: all[0] }); const b = w.progress.totalExp; expect(b).toBeGreaterThan(a); w.bus.emit('skill', { cat: 'bella', player: true, id: all[0] }); expect(w.progress.totalExp).toBe(b);
  for (const id of all) w.bus.emit('skill', { cat: 'bella', player: true, id }); expect(size(w.progress, 'skills')).toBe(all.length); const top = ACHIEVEMENTS.find((x) => x.id === 'skills')!; expect(w.progress.achievements.skills.done).toBe(true); expect(w.progress.unlocked).toContain(top.reward);
});
it('ignores what the other cats do', () => { const w = play('bella'); w.bus.emit('skill', { cat: 'tom', player: false, id: HEAVY[0].id }); expect(size(w.progress, 'skills')).toBe(0); });
