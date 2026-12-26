import { SUBJECTS } from '../../src/game/photo';
import { STORIES } from '../../src/missions/stories';
import { STORY_COUNT } from '../../src/achievements/achievements';
import { ALL_SKILLS } from '../../src/config/skills';
import { describe, expect, it } from 'vitest';
import { createWorld, run } from './helpers';
import { ACHIEVEMENTS, BASE_TOYS } from '../../src/achievements/achievements';
import { COLLECTIBLES, ROOMS } from '../../src/environment/layout';
import { ITEMS, ITEM_BY_ID } from '../../src/inventory/items';
import { WEAR_ICONS } from '../../src/ui/WearIcon';
import { WEARABLES } from '../../src/cats/wearables';
import { expForLevel } from '../../src/config/balance';
import { restore, serialize, validate } from '../../src/save/save';
import { stepPlayer } from '../../src/game/player';
import { DAILY, WEEKLY, refreshMissions, swapMission } from '../../src/missions/missions';
import { HUMAN_IDS } from '../../src/game/types';

const P = { x: 0, y: 0, z: 0 };
describe('progression', () => {
  it('can earn every achievement, each with EXP and a real reward', () => {
    const w = createWorld(); w.controlled = true; const b = w.bus, cat = 'bella' as const, player = true; expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(21);
    const rep = (n: number, f: (i: number) => void): void => { for (let i = 0; i < n; i++) { w.clock += 200; f(i); } };
    rep(20, (i) => b.emit('scratched', { cat, player, furniture: 'x', type: ['sofa', 'carpet', 'curtain', 'bed', 'post'][i % 5], damage: 1, pos: P })); rep(50, () => b.emit('knocked', { cat, player, prop: 'a', type: 'mug', pos: P })); rep(20, () => b.emit('ate', { cat, player }));
    rep(10, (i) => { b.emit('slept', { cat, player, spot: `s${i}`, room: 'living', unusual: false }); b.emit('hideWon', { cat, seeker: 'fahim' }); b.emit('messCleaned', { by: 'player', type: 'poop', id: 1, madeByPlayer: false, playerHelped: true }); b.emit('hid', { cat, player, spot: `box${i}`, type: 'box' }); });
    w.minutes = 23 * 60; ROOMS.forEach((r) => b.emit('roomEntered', { cat, room: r.id, player })); rep(20, () => { b.emit('messMade', { cat, player, type: 'poop', id: 1, room: 'living', pos: P }); b.emit('messCleaned', { by: 'juwan', type: 'poop', id: 1, madeByPlayer: true, playerHelped: false }); });
    HUMAN_IDS.forEach((human) => { b.emit('petted', { cat, human, player }); b.emit('interactedHuman', { cat, human, player, kind: 'rub' }); }); BASE_TOYS.forEach((toy) => b.emit('played', { cat, player, toy })); rep(5, () => b.emit('played', { cat, player, toy: 'butterfly' })); rep(15, () => b.emit('catSocial', { cat, other: 'tom', player, kind: 'play' }));
    COLLECTIBLES.forEach((c) => b.emit('collectible', { id: c.id, cat })); rep(8, (i) => b.emit('funnyEvent', { id: `e${i}`, title: '', text: '' })); ['a', 'b', 'c'].forEach((anim) => b.emit('rareAnim', { cat, anim }));  ALL_SKILLS.forEach((id) => b.emit('skill', { cat, player, id })); expect(STORIES).toHaveLength(STORY_COUNT); STORIES.forEach((s) => b.emit('storyDone', { id: s.id, who: s.who })); b.emit('photo', { subjects: SUBJECTS.map((s) => s.id) });
    const missing = ACHIEVEMENTS.filter((a) => !w.progress.achievements[a.id]?.done).map((a) => a.id); expect(missing).toEqual([]);
    for (const a of ACHIEVEMENTS) { expect(a.exp).toBeGreaterThan(0); expect(w.progress.unlocked, a.id).toContain(a.reward); }
  });
  it('gives the Never-Ending Job 100 EXP and an exclusive item', () => { const a = ACHIEVEMENTS.find((x) => x.id === 'neverEnding')!; expect(a.goal).toBe(20); expect(a.exp).toBe(100); expect(ITEM_BY_ID[a.reward].level).toBeUndefined(); });
  it('ignores what the AI cats do', () => { const w = createWorld(); w.controlled = true; w.bus.emit('ate', { cat: 'tom', player: false }); expect(w.progress.totalExp).toBe(0); });
  it('pays less for repeating one thing, and recovers later', () => { const w = createWorld(); w.controlled = true; w.cat.needs.thirst = 40; const g: number[] = []; for (let i = 0; i < 6; i++) { const a = w.progress.totalExp; w.clock += 5; w.bus.emit('scratched', { cat: 'bella', player: true, furniture: 'x', type: 'sofa', damage: 1, pos: P }); g.push(w.progress.totalExp - a); } expect(g[0]).toBe(10); expect(g[5]).toBeLessThanOrEqual(1); w.clock += 400; const a = w.progress.totalExp; w.bus.emit('scratched', { cat: 'bella', player: true, furniture: 'x', type: 'sofa', damage: 1, pos: P }); expect(w.progress.totalExp - a).toBe(10); });
  it('needs more EXP each level, without a wall', () => { for (let l = 1; l < 25; l++) { expect(expForLevel(l + 1)).toBeGreaterThan(expForLevel(l)); expect(expForLevel(l + 1) / expForLevel(l)).toBeLessThan(2); } });
  it('has a model and a drawing for every wearable', () => { expect(ITEMS.filter((x) => x.kind === 'wear' && !WEAR_ICONS.includes(x.id)).map((x) => x.id)).toEqual([]); for (const i of ITEMS.filter((x) => x.kind === 'wear')) { expect(WEARABLES[i.id], i.id).toBeTruthy(); expect(WEARABLES[i.id].build().parts.length).toBeGreaterThan(0); } });
  it('renews missions by in-game day, swaps freely, tracks progress', () => { const w = createWorld(); w.controlled = true; refreshMissions(w.progress, 1); const d = w.progress.daily.map((m) => m.id); expect(d).toHaveLength(3); swapMission(w.progress, d[0]); expect(w.progress.daily[0].id).not.toBe(d[0]); refreshMissions(w.progress, 2); expect(w.progress.daily.some((m) => m.done)).toBe(false); expect(DAILY.length + WEEKLY.length).toBeGreaterThan(12); });
});
describe('saving', () => {
  it('round-trips and rejects damage', () => {
    const w = createWorld(); w.controlled = true; run(w, 60); w.cats.tom.needs.hunger = 33; w.progress.level = 7; w.progress.coats.tom = 'calico'; const s = JSON.parse(JSON.stringify(serialize(w))); expect(validate(s)).toBeTruthy(); const w2 = createWorld(); restore(w2, validate(s)!); expect(w2.cats.tom.needs.hunger).toBe(33); expect(w2.progress).toEqual(w.progress); expect(Math.round(w2.minutes)).toBe(Math.round(w.minutes)); expect(w2.messes.length).toBe(w.messes.length);
    for (const bad of [null, 5, {}, { ...s, v: 9 }, { ...s, chaos: 99.5 }, { ...s, cats: {} }, { ...s, sum: 'x' }]) expect(validate(bad)).toBeNull(); run(w2, 30);
  });
});
describe('climbing', () => {
  /** Real jumps through the player controller: from, then each platform in turn. */
  const hop = (from: [number, number, number], ...to: [number, number, number][]): number => { const w = createWorld(); w.controlled = true; const c = w.cat; c.action = null; c.pos = { x: from[0], y: from[1], z: from[2] }; for (const [x, y, z] of to) { let best = -1; for (const wait of [0.05, 0.15, 0.3]) { const s = { ...c.pos }; c.yaw = Math.atan2(x - s.x, z - s.z); w.input.jump = true; for (let t = 0; t < 1.5; t += 1 / 60) { const dx = x - c.pos.x, dz = z - c.pos.z, d = Math.hypot(dx, dz), go = t > wait && d > 0.05; w.input.x = go ? dx / d * Math.min(1, d * 6) : 0; w.input.z = go ? dz / d * Math.min(1, d * 6) : 0; w.clock += 1 / 60; stepPlayer(w, c, 1 / 60); } best = c.pos.y; if (Math.abs(best - y) < 0.12) break; c.pos = s; c.vy = 0; c.grounded = true; } if (Math.abs(best - y) > 0.12) return best; } return c.pos.y; };
  it('reaches the bookshelf by the wall steps', () => expect(hop([-7.1, 0, 3.6], [-7.77, 0.7, 3.32], [-7.77, 1.3, 3.9], [-7.76, 1.89, 4.55])).toBeGreaterThan(1.8));
  it('reaches the top of the fridge from the counter', () => expect(hop([-5.2, 0, -6.4], [-5.2, 0.9, -7.1], [-4.5, 1.76, -7.2])).toBeGreaterThan(1.7));
  it('reaches the top of the cat tree', () => expect(hop([6.6, 0, 3.4], [7.38, 0.6, 3.48], [7.46, 1.16, 3.96], [7.5, 1.73, 3.55])).toBeGreaterThan(1.65));
  it('reaches the bathtub', () => expect(hop([0.8, 0, -6.5], [0.0, 0.14, -6.7])).toBeGreaterThan(0.1));
});
