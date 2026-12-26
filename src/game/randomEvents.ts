import { CHAOS, EVENTS } from '../config/balance';
import { PROPS } from '../config/props';
import { CATS } from '../config/cats';
import { ROOMS } from '../environment/layout';
import * as A from '../interactions/catActions';
import { assign } from '../ai/humanRunner';
import { repair } from '../ai/humanBrain';
import { followHuman } from '../ai/catBrain';
import { hsActive } from '../ai/hideSeek';
import { standing, topple } from './skills';
import { dist2, pick, rand, type Cat, type HumanTask, type World } from './world';
import { CAT_IDS, HUMAN_IDS, type CatId } from './types';

interface RandomEvent { id: string; title: string; text: string; weight: number; can: (w: World) => boolean; run: (w: World) => void }
const free = (w: World, id: CatId): boolean => !w.isPlayer(id) && !['Eat', 'Drink', 'Toilet'].includes(w.cats[id].state) && !w.cats[id].arcs.length && w.cats[id].needs.toilet > 12;
const npc = (w: World): Cat[] => CAT_IDS.filter((i) => free(w, i)).map((i) => w.cats[i]);
const lap = (w: World, c: Cat, n: number): void => { const r = pick(ROOMS.filter((q) => q.indoor)); A.setAction(w, c, { ...A.wander(w, c, rand(r.x0 + 0.5, r.x1 - 0.5), rand(r.z0 + 0.5, r.z1 - 0.5), true), dur: 0.1, end: () => { if (n > 0 && !w.isPlayer(c.id)) lap(w, c, n - 1); } }); c.zoom = w.clock + 8; };

export const RANDOM_EVENTS: RandomEvent[] = [
  { id: 'zoomies', title: 'Simba has the zoomies', text: 'Nobody knows why. Least of all Simba.', weight: 3, can: (w) => free(w, 'simba') && w.cats.simba.needs.energy > 35, run: (w) => { w.emote(w.cats.simba, 'bang'); lap(w, w.cats.simba, 3); } },
  { id: 'bellaKnock', title: 'Bella is staring at something breakable', text: 'This never ends well.', weight: 3, can: (w) => free(w, 'bella') && !!shelfProp(w, w.cats.bella), run: (w) => { const p = shelfProp(w, w.cats.bella); if (p) A.setAction(w, w.cats.bella, A.knock(w, w.cats.bella, p)); } },
  { id: 'tomNap', title: 'Tom has fallen asleep somewhere odd', text: 'Comfort is a state of mind.', weight: 2, can: (w) => free(w, 'tom'), run: (w) => { const c = w.cats.tom, s = pick(w.spots.filter((q) => ['perch', 'sleep'].includes(q.kind) && q.pos.y > 0.4 && q.pos.y < 1.2 && (q.comfort ?? 0) < 0.72 && !w.spotTaken(q))); A.setAction(w, c, A.sleep(w, c, s, 34, true)); } },
  { id: 'missingCat', title: 'Fahim cannot find one of the cats', text: 'Have you looked in the boxes?', weight: 2, can: (w) => npc(w).length > 0 && w.humans.fahim.state !== 'Sleep' && (w.humans.fahim.task?.pri ?? 0) < 20, run: (w) => searchFor(w, pick(npc(w))) },
  { id: 'damageFound', title: 'Dhilah found the scratches', text: 'There will be questions.', weight: 3, can: (w) => w.humans.dhilah.state !== 'Sleep' && Object.values(w.damage).some((d) => d >= 28) && (w.humans.dhilah.task?.pri ?? 0) < 18, run: (w) => { const r = repair(w, w.humans.dhilah); if (r) assign(w, w.humans.dhilah, { ...r, start: () => { w.line(w.humans.dhilah, 'damage', 'cross'); w.humans.dhilah.anim = 'react'; } }, true); } },
  { id: 'tomLean', title: 'Tom leaned on something heavy', text: 'It lost.', weight: 2, can: (w) => free(w, 'tom') && w.cats.tom.state !== 'Sleep' && standing(w).length > 0, run: (w) => { const c = w.cats.tom, p = standing(w).sort((a, b) => dist2(a.pos, c.pos) - dist2(b.pos, c.pos))[0]; A.setAction(w, c, topple(w, c, p)); } },
  { id: 'juwanMess', title: 'Juwan can sense a mess', text: 'It is a gift. It is a curse.', weight: 2, can: (w) => w.messes.some((m) => !m.known) && w.humans.juwan.state !== 'Sleep', run: (w) => { for (const m of w.messes) m.known = true; } },
  { id: 'catChase', title: 'High-speed chase indoors', text: 'Please keep all vases inside the vehicle.', weight: 3, can: (w) => npc(w).length >= 2 && !w.isNight, run: (w) => { const [a, b] = npc(w).sort((x, y) => CATS[y.id].traits.energetic - CATS[x.id].traits.energetic); lap(w, b, 1); A.setAction(w, a, A.chase(w, a, b)); w.emote(a, 'bang'); w.emote(b, 'bang'); } },
  { id: 'toyFight', title: 'Two cats, one toy', text: 'Sharing is not in the vocabulary.', weight: 2, can: (w) => npc(w).length >= 2 && [...w.props.values()].some((p) => PROPS[p.type].toy && p.pos.y < 0.2), run: (w) => { const [a, b] = npc(w), t = [...w.props.values()].filter((p) => PROPS[p.type].toy && p.pos.y < 0.2 && p.status !== 'gone').sort((x, y) => dist2(x.pos, a.pos) - dist2(y.pos, a.pos))[0]; A.setAction(w, a, A.playToy(w, a, t)); A.setAction(w, b, A.playToy(w, b, t)); } },
  { id: 'binRaid', title: 'Somebody is in the bin', text: 'It smelled important.', weight: 2, can: (w) => npc(w).length > 0 && ['binK.bin0', 'binL.binSmall0'].some((i) => w.props.get(i)?.status === 'home'), run: (w) => { const p = ['binK.bin0', 'binL.binSmall0'].map((i) => w.props.get(i)).find((q) => q?.status === 'home'); if (p) { const c = pick(npc(w)); A.setAction(w, c, A.knock(w, c, p)); } } },
  // Only once things have got out of hand
  { id: 'familyMeeting', title: 'Emergency family meeting', text: 'The agenda is cats.', weight: 5, can: (w) => w.chaos > CHAOS.wildAt && !w.isNight, run: (w) => { const spots = [[-3.4, 2.2], [-2.6, 1.6], [-2.5, 2.7]]; HUMAN_IDS.forEach((id, i) => { const h = w.humans[id]; if (h.task && h.task.pri >= 40) return; const t: HumanTask = { kind: 'meeting', state: 'Interact', anim: 'talk', pri: 33, at: { x: spots[i][0], z: spots[i][1] }, dur: 9, look: () => ({ x: -2.8, y: 1.3, z: 2.2 }), start: () => w.line(h, 'chaos', 'cross', 4), end: () => w.addChaos(-4) }; assign(w, h, t, true); }); } },
  { id: 'allZoom', title: 'Everyone has the zoomies', text: 'The house has reached critical chaos.', weight: 3, can: (w) => w.chaos > CHAOS.wildAt && npc(w).length > 0, run: (w) => npc(w).forEach((c) => { w.emote(c, 'bang'); lap(w, c, 2); }) },
  { id: 'meltdown', title: 'Juwan needs a moment', text: 'Let him have this.', weight: 3, can: (w) => w.chaos > CHAOS.wildAt && w.humans.juwan.state !== 'Sleep' && (w.humans.juwan.task?.pri ?? 0) < 40, run: (w) => { const j = w.humans.juwan; assign(w, j, { kind: 'meltdown', state: 'React', anim: 'despair', pri: 34, dur: 5, start: () => w.line(j, 'chaos', 'shock', 4) }, true); } },
];
const shelfProp = (w: World, c: Cat) => [...w.props.values()].filter((p) => p.status === 'home' && p.home.y > 0.35 && p.home.y < 1.15 && PROPS[p.type].breakAt !== null).sort((a, b) => dist2(a.pos, c.pos) - dist2(b.pos, c.pos))[0];

function searchFor(w: World, c: Cat): void {
  const s = pick(w.spots.filter((q) => q.kind === 'hide' && q.room !== 'garden' && q.humanApproach && !w.spotTaken(q))); A.setAction(w, c, A.hide(w, c, s, 40));
  const f = w.humans.fahim, decoys = w.spots.filter((q) => q.kind === 'hide' && q !== s && q.humanApproach && q.room !== 'garden').sort((a, b) => dist2(a.pos, f.pos) - dist2(b.pos, f.pos)).slice(0, 6).sort(() => Math.random() - 0.5).slice(0, 2);
  const look = (i: number): HumanTask => { const q = i < decoys.length ? decoys[i] : s; return { kind: 'search', state: 'Search', anim: 'search', pri: 22, at: q.humanApproach, reach: 0.35, dur: 2.4, look: () => q.pos, start: () => w.line(f, 'search'), next: () => (i < decoys.length ? look(i + 1) : { kind: 'foundCat', state: 'PetCat', anim: 'pet', pri: 22, dur: 3, look: () => c.pos, start: () => { w.line(f, 'found', 'happy'); w.rel(c, 'fahim', 3); w.emote(c, 'heart'); } }) }; };
  assign(w, f, look(0), true);
}

/** Runs one named event now, if it is possible. */
export function fireEvent(w: World, id: string): boolean {
  const e = RANDOM_EVENTS.find((x) => x.id === id); if (!e || !e.can(w)) return false;
  w.lastEvent = id; e.run(w); w.addChaos(CHAOS.event * 0.4); w.bus.emit('funnyEvent', { id: e.id, title: e.title, text: e.text }); return true;
}
export function stepEvents(w: World): void {
  if (w.tutorial) return;
  juwanMoments(w);
  if (w.clock < w.nextEvent || hsActive(w)) return;
  w.nextEvent = w.clock + rand(...EVENTS.every) * (w.chaos > CHAOS.wildAt ? 0.65 : 1);
  const list = RANDOM_EVENTS.filter((e) => e.id !== w.lastEvent && e.can(w)); let r = Math.random() * list.reduce((n, e) => n + e.weight, 0);
  for (const e of list) if ((r -= e.weight) <= 0) { fireEvent(w, e.id); return; }
}
/** The running jokes between Juwan and the cats. Events D and F live in ai/juwan.ts. */
function juwanMoments(w: World): void {
  const j = w.humans.juwan;
  const say = (id: string, title: string, text: string): void => w.bus.emit('funnyEvent', { id, title, text });
  // A: the living room was clean for a moment
  if ((j.cool.finishedLiving ?? 0) > 0 && w.clock - j.cool.finishedLiving > 1.5) {
    j.cool.finishedLiving = 0; const s = w.cats.simba;
    if (free(w, 'simba') && w.cooled(j, 'evA') && s.state !== 'Sleep') {
      w.setCool(j, 'evA', 260); const at = w.nav.cat.nearest(rand(-4.2, -2), rand(1.5, 4)); if (!at) return;
      A.setAction(w, s, { ...A.accident(w, s), kind: 'accident', at, run: true, dur: 1.6, end: (d) => { if (d) { w.addMess('paws', s.pos.x, s.pos.z, 'simba', false); say('A', 'It was clean for four seconds', 'Simba could not leave a shiny floor alone.'); } } });
    }
  }
  if (j.state !== 'Clean' || j.cleaning === null) return;
  // B, C, E: company while he works
  const b = w.cats.bella, t = w.cats.tom;
  if (w.cooled(j, 'evB') && free(w, 'bella') && b.state !== 'Sleep' && dist2(b.pos, j.pos) < 7) { w.setCool(j, 'evB', 170); if (Math.random() < 0.55) { A.setAction(w, b, A.stealMop(w, b)); say('B', 'Bella has discovered the mop', 'It moves. It is stringy. It must be hunted.'); return; } }
  if (w.cooled(j, 'evC') && free(w, 'tom') && dist2(t.pos, j.pos) < 7) { w.setCool(j, 'evC', 200); if (Math.random() < 0.5) { const at = w.nav.cat.nearest(j.pos.x + 0.7, j.pos.z + 0.5); if (at) { A.setAction(w, t, { ...A.sleep(w, t, null, 24, true), at }); say('C', 'Tom is supervising', 'With his eyes closed, right beside the wet floor.'); return; } } }
  if (w.cooled(j, 'evE')) { w.setCool(j, 'evE', 150); const c = npc(w).filter((x) => x.state !== 'Sleep' && dist2(x.pos, j.pos) < 8).sort((x, y) => y.rel.juwan - x.rel.juwan)[0]; if (c && Math.random() < 0.6) { A.setAction(w, c, followHuman(w, c, 'juwan', 26)); say('E', `${CATS[c.id].name} is Juwan’s new shadow`, 'Every step. Every single step.'); } }
  if (w.cooled(j, 'evF') && npc(w).length) { w.setCool(j, 'evF', 190); const m = w.messes.find((q) => q.id === j.cleaning), c = npc(w).filter((x) => x.state !== 'Sleep' && dist2(x.pos, j.pos) < 5)[0]; if (m && c && Math.random() < 0.45) A.setAction(w, c, { kind: 'sitMess', state: 'Idle', anim: 'sit', at: null, to: null, track: () => m, reach: 0.3, dur: 4 }); }
}
