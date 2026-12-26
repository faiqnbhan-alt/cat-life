import { describe, expect, it } from 'vitest';
import { createWorld, run } from './helpers';
import { STORIES, startStory, storyLead, storyNow, storyText } from '../../src/missions/stories';
import * as A from '../../src/interactions/catActions';
import { Tutorial } from '../../src/game/tutorial';
import { startHideSeek } from '../../src/ai/hideSeek';
import { restore, serialize, validate } from '../../src/save/save';
import { ACHIEVEMENTS } from '../../src/achievements/achievements';
import { switchCat } from '../../src/game/sim';
import { dist2, type World } from '../../src/game/world';
import { HUMAN_IDS, NEED_IDS, type HumanId } from '../../src/game/types';

const play = (): World => { const w = createWorld(); w.controlled = true; w.nextEvent = 1e9; w.minutes = 600; for (const n of NEED_IDS) w.cat.needs[n] = 85; run(w, 1); return w; };
const tp = (w: World, x: number, z: number): void => { A.setAction(w, w.cat, null); w.cat.arcs = []; w.cat.grounded = true; const p = w.nav.cat.nearest(x, z)!; w.cat.pos = { x: p.x, y: 0, z: p.z }; };
const rub = (w: World, id: HumanId): void => { const h = w.humans[id]; if (h.state === 'Sleep') h.task = null; tp(w, h.pos.x + 0.6, h.pos.z); A.setAction(w, w.cat, A.rubHuman(w, w.cat, id)); run(w, 7); };
/** Plays one step the way a player would. */
const act = (w: World): void => {
  const s = storyNow(w)!, step = s.story.steps[s.step], c = w.cat;
  switch (step.play) {
    case 'fahim': case 'dhilah': case 'juwan': rub(w, step.play); break;
    case 'find': tp(w, w.find!.at.x, w.find!.at.z); run(w, 0.5); break;
    case 'nap': { const b = w.spots.find((q) => q.kind === 'sleep' && q.room === 'bedroom1')!; tp(w, b.catApproach!.x, b.catApproach!.z); A.setAction(w, c, A.sleep(w, c, b, 60)); run(w, 9); break; }
    case 'mess': tp(w, -3, 3); A.setAction(w, c, A.accident(w, c)); run(w, 4); break;
    case 'mop': for (let i = 0; i < 90 && w.humans.juwan.carry !== 'mop'; i++) { if (!w.messes.length) w.addMess('spill', -3, 3, c.id, true); for (const m of w.messes) m.known = true; run(w, 1); } tp(w, w.humans.juwan.pos.x + 0.5, w.humans.juwan.pos.z); A.setAction(w, c, A.stealMop(w, c)); run(w, 4); break;
    case 'lost': { const o = w.cats[s.cat!]; run(w, 25); tp(w, o.pos.x, o.pos.z); run(w, 0.6); break; }
    case 'friend': { const o = w.cats[s.cat!]; tp(w, o.pos.x + 0.6, o.pos.z); A.setAction(w, c, A.groomFriend(w, c, o)); run(w, 9); break; }
    case 'jar': { const p = [...w.props.values()].find((q) => q.type === 'treatJar')!; p.touched = w.clock; p.lastCat = c.id; p.lastPlayer = true; w.bus.emit('knocked', { cat: c.id, player: true, prop: p.id, type: p.type, pos: p.pos }); run(w, 0.3); break; }
    case 'eat': { const b = w.bowls.find((q) => q.kind === 'food')!; b.level = 80; c.needs.hunger = 40; tp(w, b.spot.catApproach!.x, b.spot.catApproach!.z); A.setAction(w, c, A.eat(w, c, b.spot)); run(w, 7); break; }
    case 'hide': { const b = w.spotById['boxLiving2:hide0']; tp(w, b.catApproach!.x, b.catApproach!.z); A.setAction(w, c, A.hide(w, c, b, 999)); run(w, 9); break; }
    case 'clean': { const m = w.messes[0]; tp(w, m.x + 0.4, m.z); A.setAction(w, c, A.buryMess(w, c, m)); run(w, 7); break; }
    case 'calm': w.messes.length = 0; w.chaos = 5; run(w, 45, () => { w.messes.length = 0; w.chaos = 5; }); break;
    case 'everyone': for (const h of HUMAN_IDS) rub(w, h); break;
  }
};

describe('family stories', () => {
  it('has a good handful, three steps each, about everybody', () => { expect(STORIES.length).toBeGreaterThanOrEqual(7); for (const s of STORIES) { expect(s.steps).toHaveLength(3); expect(s.memory.length).toBeGreaterThan(10); } expect(new Set(STORIES.map((s) => s.who)).size).toBe(3); });
  it.each(STORIES.map((s) => s.id))('%s can be played to the end', (id) => {
    const w = play(), who = STORIES.find((s) => s.id === id)!.who, before = w.cat.rel[who], exp = w.progress.totalExp; startStory(w, id); run(w, 0.5);
    for (let k = 0; k < 3; k++) { const s = storyNow(w)!; expect(s.step, `step ${k + 1}: ${storyText(w)}`).toBe(k); for (let n = 0; n < 4 && storyNow(w)?.step === k; n++) act(w); }
    expect(storyNow(w)).toBeNull(); expect(w.progress.sets.stories).toContain(id); expect(w.cat.rel[who]).toBeGreaterThan(before); expect(w.progress.totalExp).toBeGreaterThan(exp + 30); expect(w.find).toBeNull(); expect(w.holding).toBeNull();
  });
  it('can show the way to every step that has a place', () => { for (const q of STORIES) for (let k = 0; k < 3; k++) { const w = play(); startStory(w, q.id, k); run(w, 0.4); const l = storyLead(w); if (l) expect(w.nav.cat.path(w.cat.pos, l.at), `${q.id} ${k}`).toBeTruthy(); } });
  it('starts by itself, one at a time, and never while there is something else going on', () => {
    const w = play(); expect(storyNow(w)).toBeNull(); run(w, 40); expect(storyNow(w)!.story.id).toBe(STORIES[0].id); const a = play(); a.tutorial = new Tutorial(a, 0); run(a, 45); expect(storyNow(a)).toBeNull();
    const b = play(); startHideSeek(b, 'fahim'); b.storyAt = 0; run(b, 10); expect(b.hs.phase).toBe('count'); expect(storyNow(b)).toBeNull(); const m = createWorld(); m.nextEvent = 1e9; run(m, 60); expect(storyNow(m)).toBeNull();
  });
  it('carries on after loading a save', () => { const w = play(); startStory(w, 'keys', 1); run(w, 0.5); const at = { ...w.find!.at }, d = validate(JSON.parse(JSON.stringify(serialize(w))))!; const n = createWorld(); n.controlled = true; restore(n, d); run(n, 0.5); expect(storyNow(n)!.step).toBe(1); expect(dist2(n.find!.at, at)).toBeLessThan(0.01); });
  it('never loses the cat you are playing', () => { const w = play(); switchCat(w, 'tom'); startStory(w, 'lost', 1); run(w, 0.5); expect(storyNow(w)!.cat).not.toBe('tom'); switchCat(w, storyNow(w)!.cat!); run(w, 0.5); expect(storyNow(w)!.cat).not.toBe(w.player); });
  it('gives a clue about the lost cat when it takes a while', () => { const w = play(); startStory(w, 'lost', 1); run(w, 5); const a = storyText(w); run(w, 40); expect(storyText(w)).not.toBe(a); });
  it('remembers the whole family once all are done', () => { const w = play(); for (const s of STORIES) w.bus.emit('storyDone', { id: s.id, who: s.who }); expect(w.progress.achievements.family.done).toBe(true); expect(w.progress.unlocked).toContain(ACHIEVEMENTS.find((a) => a.id === 'family')!.reward); run(w, 60); expect(storyNow(w)).toBeNull(); });
});
