import { describe, expect, it } from 'vitest';
import { createWorld, run } from './helpers';
import { HELP, leadTo, sadness, speedFactor, thriving, wayTo, worstNeed } from '../../src/game/care';
import { Tutorial } from '../../src/game/tutorial';
import { startHideSeek } from '../../src/ai/hideSeek';
import { interactions } from '../../src/interactions/prompts';
import { expForLevel, EXP, NEEDS } from '../../src/config/balance';
import * as A from '../../src/interactions/catActions';
import { NEED_IDS, type NeedId } from '../../src/game/types';
import type { World } from '../../src/game/world';

const play = (): World => { const w = createWorld(); w.controlled = true; w.nextEvent = 1e9; for (const n of NEED_IDS) w.cat.needs[n] = 80; w.cat.pos = { x: -3, y: 0, z: 3 }; return w; };
const notices = (w: World): string[] => { const out: string[] = []; w.bus.on('notice', (e) => out.push(e.text)); return out; };

describe('needs matter, gently', () => {
  it('slows a hungry or sad cat a little and never stops it', () => {
    const w = play(), c = w.cat; expect(speedFactor(c)).toBe(1);
    c.needs.hunger = 10; const hungry = speedFactor(c); expect(hungry).toBeLessThan(1); c.needs.happiness = 5; expect(speedFactor(c)).toBeLessThan(hungry);
    for (const n of NEED_IDS) c.needs[n] = 0; expect(speedFactor(c)).toBeGreaterThan(0.6);
  });
  it('shows sadness in the body, and it fades again', () => {
    const w = play(), c = w.cat; expect(sadness(c)).toBe(0); c.needs.happiness = 2; run(w, 3); expect(c.gloom).toBeGreaterThan(0.6); c.needs.happiness = 80; run(w, 4); expect(c.gloom).toBeLessThan(0.1);
  });
  it('makes people less keen to stroke a dirty cat', () => {
    const got = (dirt: number): number => { const w = play(), c = w.cat, h = w.humans.dhilah; c.needs.hygiene = dirt; c.needs.affection = 20; c.pos = { x: h.pos.x + 0.5, y: 0, z: h.pos.z }; A.setAction(w, c, A.rubHuman(w, c, 'dhilah')); c.action!.end!(true); return c.needs.affection; };
    expect(got(5)).toBeLessThan(got(90)); expect(got(5)).toBeGreaterThan(20);
  });
  it('lets a lonely cat get bored faster', () => { const f = (a: number): number => { const w = play(); w.cat.needs.affection = a; w.humans.fahim.pos.x = w.humans.dhilah.pos.x = w.humans.juwan.pos.x = 6; const h = w.cat.needs.happiness; run(w, 20); return h - w.cat.needs.happiness; }; expect(f(5)).toBeGreaterThan(f(80) * 1.2); });
  it('pays more EXP while every need is good', () => {
    const earn = (hunger: number): number => { const w = play(); w.cat.needs.hunger = hunger; const a = w.progress.totalExp; w.bus.emit('scratched', { cat: 'bella', player: true, furniture: 'x', type: 'sofa', damage: 1, pos: { x: 0, y: 0, z: 0 } }); return w.progress.totalExp - a; };
    expect(earn(80)).toBeGreaterThan(earn(30)); expect(earn(30)).toBe(EXP.scratch); const w = play(); expect(thriving(w.cat)).toBe(true); w.cat.needs.thirst = 30; expect(thriving(w.cat)).toBe(false);
  });
});
describe('finding what the cat needs', () => {
  it.each(NEED_IDS)('knows the way for %s, or that the cat can do it right here', (n) => {
    const w = play(), to = wayTo(w, n); expect(HELP[n].low.length).toBeGreaterThan(2); if (n === 'hygiene') { expect(to).toBeNull(); return; }
    expect(to).toBeTruthy(); leadTo(w, n); expect(w.guide).toBeTruthy();
  });
  it.each(['hunger', 'thirst', 'toilet', 'energy', 'happiness'] as NeedId[])('ends where the cat can satisfy %s', (n) => {
    const w = play(); w.cat.needs[n] = 15; for (const c of ['tom', 'simba'] as const) w.cats[c].pos = { x: -7, y: 0, z: 13 }; leadTo(w, n); const g = w.guide!, e = g.spot?.catApproach ?? w.nav.cat.nearest(g.at.x, g.at.z)!;
    w.cat.pos = { x: e.x, y: 0, z: e.z }; w.cat.yaw = Math.atan2(g.at.x - e.x, g.at.z - e.z); const ids = interactions(w).map((i) => i.id); expect(ids).toContain(g.spot?.id ?? g.id);
  });
  it('skips an empty bowl when another one has food', () => { const w = play(), food = w.bowls.filter((b) => b.kind === 'food'); expect(food.length).toBeGreaterThan(1); const first = wayTo(w, 'hunger')!.spot!; w.bowlAt(first.furniture)!.level = 0; expect(wayTo(w, 'hunger')!.spot!.id).not.toBe(first.id); });
  it('picks the worst need', () => { const w = play(); w.cat.needs.thirst = 22; w.cat.needs.hunger = 30; expect(worstNeed(w.cat)).toBe('thirst'); });
});
describe('reminders', () => {
  it('says it once when a need gets low and shows the way when it is urgent', () => {
    const w = play(), said = notices(w); w.cat.needs.hunger = NEEDS.hunger.low + 0.05; run(w, 4); expect(said.filter((s) => /hungry/i.test(s))).toHaveLength(1); expect(w.guide).toBeNull();
    w.cat.needs.hunger = NEEDS.hunger.urgent + 0.05; run(w, 4); expect(said.filter((s) => /hungry/i.test(s))).toHaveLength(2); expect(w.guide?.spot?.kind).toBe('food'); run(w, 20); expect(said.filter((s) => /hungry/i.test(s))).toHaveLength(2);
  });
  it('stops leading once the need is better', () => { const w = play(); w.cat.needs.hunger = 15; run(w, 1); expect(w.guide).toBeTruthy(); w.cat.needs.hunger = 70; run(w, 1); expect(w.guide).toBeNull(); });
  it('keeps quiet during the tutorial and hide and seek', () => {
    const a = play(), sa = notices(a); a.tutorial = new Tutorial(a, 0); a.cat.needs.thirst = 10; run(a, 3); expect(sa).toHaveLength(0);
    const b = play(), sb = notices(b); startHideSeek(b, 'fahim'); b.cat.needs.thirst = 10; run(b, 3); expect(sb).toHaveLength(0);
  });
  it('never talks about the other cats', () => { const w = play(), said = notices(w); w.cats.tom.needs.hunger = 5; run(w, 2); expect(said).toHaveLength(0); });
});
describe('the first level', () => {
  it('arrives with the end of the tutorial, not for walking through doors', () => {
    const w = createWorld(); w.controlled = true; w.tutorial = new Tutorial(w, 3); w.nextEvent = 1e9;
    for (const room of ['living', 'hallway', 'kitchen', 'feeding', 'dining', 'garden', 'bathroom', 'balcony'] as const) w.bus.emit('roomEntered', { cat: 'bella', room, player: true }); expect(w.progress.level).toBe(1); expect(w.progress.exp).toBeLessThan(expForLevel(1));
    w.bus.emit('tutorialDone', {}); expect(w.progress.level).toBe(2);
  });
});
