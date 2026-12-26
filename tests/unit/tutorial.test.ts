import { describe, expect, it } from 'vitest';
import { createWorld, run } from './helpers';
import { STEPS, Tutorial } from '../../src/game/tutorial';
import { guideTo, standNear } from '../../src/game/guide';
import { interactions } from '../../src/interactions/prompts';
import { PROPS } from '../../src/config/props';
import * as A from '../../src/interactions/catActions';
import type { World } from '../../src/game/world';

const start = (from = 0): World => { const w = createWorld(); w.controlled = true; w.tutorial = new Tutorial(w, from); return w; };
const at = (w: World): string => w.tutorial ? STEPS[w.tutorial.step].id : 'over';
const until = (w: World, id: string, secs: number): void => { for (let t = 0; t < secs && at(w) !== id; t += 0.5) run(w, 0.5); expect(at(w)).toBe(id); };
const step = (w: World, secs = 1): void => run(w, secs);

describe('tutorial', () => {
  it('teaches a new player from looking around to hiding, by doing', () => {
    const w = start(), c = () => w.cat; let exp = 0; w.bus.on('exp', (e) => { if (e.reason === 'Tutorial finished') exp += e.amount; });
    expect(at(w)).toBe('look'); step(w); expect(at(w)).toBe('look'); w.tutorial!.looked(2); step(w, 1.5);
    expect(at(w)).toBe('walk'); w.input.z = 1; step(w, 2.5); w.input.z = 0; step(w, 1.5);
    expect(at(w)).toBe('jump'); w.input.jump = true; step(w, 2.5);
    expect(at(w)).toBe('hello'); for (let t = 0; t < 30 && Math.hypot(w.humans.dhilah.pos.x - c().pos.x, w.humans.dhilah.pos.z - c().pos.z) > 4; t++) step(w); expect(w.humans.dhilah.room).toBe('living');
    A.setAction(w, c(), A.rubHuman(w, c(), 'dhilah')); until(w, 'knock', 14);
    const p = [...w.props.values()].find((q) => q.id === w.tutorial!.prop)!; expect(p.status).toBe('home'); A.setAction(w, c(), A.knock(w, c(), p)); until(w, 'watch', 12);
    expect(w.messes.some((m) => m.byPlayer)).toBe(true); until(w, 'eat', 60); expect(c().needs.hunger).toBeLessThan(65);
    A.setAction(w, c(), A.eat(w, c(), w.guide!.spot!)); until(w, 'hide', 30);
    A.setAction(w, c(), A.hide(w, c(), w.guide!.spot!, 9999)); until(w, 'done', 20); step(w, 12);
    expect(at(w)).toBe('over'); expect(w.progress.tutorial).toBe(99); expect(exp).toBeGreaterThan(0); expect(w.guide).toBeNull();
  }, 60000);
  it('moves on by itself if Juwan is held up', () => { const w = start(STEPS.findIndex((s) => s.id === 'watch')); w.humans.juwan.pos = { x: 6, y: 0, z: 13 }; w.messes.length = 0; run(w, 60); expect(at(w)).toBe('eat'); });
  it('can be skipped at any point', () => { const w = start(3); step(w); w.tutorial!.skip(); step(w); expect(w.tutorial).toBeNull(); expect(w.guide).toBeNull(); expect(w.progress.tutorial).toBe(99); });
  it('remembers where it was', () => { const w = start(); w.tutorial!.looked(3); step(w, 1.5); expect(at(w)).toBe('walk'); expect(w.progress.tutorial).toBe(2); });
  it('keeps surprises away while it runs', () => { const w = start(); run(w, 200); expect(w.lastEvent).toBe(''); });
  it('uses short instructions', () => { for (const s of STEPS) expect(s.title.split(' ').length, s.id).toBeLessThanOrEqual(8); });
});
describe('reaching things', () => {
  it('works from wherever the paw trail ends', () => {
    const w = createWorld(); w.controlled = true; for (const c of ['tom', 'simba'] as const) w.cats[c].pos = { x: -7, y: 0, z: 13 }; const missed: string[] = [];
    for (const p of [...w.props.values()].filter((q) => q.home.y > 0.3 && q.home.y < 0.75 && PROPS[q.type].breakAt !== null)) {
      w.cat.action = null; w.cat.pos = { x: -3, y: 0, z: 3 }; guideTo(w, p.pos); step(w, 0.1); const e = standNear(w, p.pos); w.cat.pos = { x: e.x, y: 0, z: e.z }; w.cat.yaw = Math.atan2(p.pos.x - e.x, p.pos.z - e.z); step(w, 0.4);
      if (!interactions(w).some((i) => i.id === p.id)) missed.push(p.id); guideTo(w, null);
    }
    expect(missed).toEqual([]);
  });
  it('works as soon as the paw prints run out, wherever the cat came from', () => {
    const w = createWorld(); w.controlled = true; for (const c of ['tom', 'simba'] as const) w.cats[c].pos = { x: -7, y: 0, z: 13 }; const v = [...w.props.values()].find((p) => p.id.startsWith('coffee.vase'))!, missed: string[] = []; let tried = 0;
    w.cat.pos = { x: -3, y: 0, z: 3 }; const e = standNear(w, v.pos);
    for (const w1 of [0.38, 0.65]) for (let i = 0; i < 16; i++) {
      const a = i * 0.3927, x = e.x + Math.sin(a) * w1, z = e.z + Math.cos(a) * w1; if (!w.nav.cat.ok(x, z)) continue;
      w.cat.action = null; w.cat.pos = { x, y: 0, z }; w.cat.yaw = Math.atan2(e.x - x, e.z - z); guideTo(w, v.pos); w.guide!.stand = e; step(w, 0.05); if (w.guide!.trail.length) continue; tried++;
      if (!interactions(w).some((q) => q.id === v.id)) missed.push(`${i}: ${Math.hypot(v.pos.x - x, v.pos.z - z).toFixed(2)} m`);
    }
    expect(tried).toBeGreaterThan(0); expect(missed).toEqual([]);
  });
});
describe('paw trail', () => {
  it('never ends underneath the furniture', () => { const w = createWorld(), v = [...w.props.values()].find((p) => p.id.startsWith('coffee.vase'))!, e = standNear(w, v.pos); expect(w.col.ceiling(e.x, e.z, 0.05, 0.1)).toBe(Infinity); });
  it('leads along the floor to its target and stops when told', () => {
    const w = createWorld(); w.controlled = true; w.cat.pos = { x: -5, y: 0, z: 4 }; guideTo(w, { x: 5.4, y: 0, z: 3.3 }); step(w, 0.2);
    const t = w.guide!.trail; expect(t.length).toBeGreaterThan(15); for (const q of t) expect(w.nav.cat.ok(q.x, q.z)).toBe(true);
    const e = t.at(-1)!; expect(Math.hypot(e.x - 5.4, e.z - 3.3)).toBeLessThan(0.8); guideTo(w, null); step(w, 0.2); expect(w.guide).toBeNull();
  });
});
