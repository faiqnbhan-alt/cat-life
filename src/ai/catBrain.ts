import { nearGap, squeeze } from '../game/skills';
import { NEEDS } from '../config/balance';
import { CATS } from '../config/cats';
import { PROPS } from '../config/props';
import { ROOMS } from '../environment/layout';
import * as A from '../interactions/catActions';
import { dist2, pick, rand, type Cat, type CatAction, type World } from '../game/world';
import { CAT_IDS, HUMAN_IDS, type HumanId, type Spot } from '../game/types';

/** Utility AI. Each option gets a score from needs, personality, time of day and
 *  cooldowns. Urgent needs always beat play. */
interface Option { kind: string; score: number; make: () => CatAction | null; cool: number }

const urgency = (v: number, low: number, urgent: number): number => (v >= low ? 0 : v <= urgent ? 2.6 + (urgent - v) / urgent : 0.6 + (low - v) / (low - urgent));
export const isNapTime = (c: Cat, hour: number): boolean => CATS[c.id].napHours.some(([a, b]) => (a < b ? hour >= a && hour < b : hour >= a || hour < b));

function closest(w: World, c: Cat, list: Spot[], extra: (s: Spot) => number = () => 0): Spot | null {
  let best: Spot | null = null, bs = Infinity;
  for (const s of list) { if (w.spotTaken(s, c.id)) continue; const d = dist2(c.pos, s.catApproach ?? s.pos) + extra(s); if (d < bs) { bs = d; best = s; } }
  return best;
}
export const foodSpot = (w: World, c: Cat): Spot | null => closest(w, c, w.bowls.filter((b) => b.kind === 'food' && b.level > 6).map((b) => b.spot));
export const waterSpot = (w: World, c: Cat): Spot | null => closest(w, c, w.bowls.filter((b) => b.kind === 'water' && b.level > 6 && b.spot.pos.y < 0.5).map((b) => b.spot));
export const litterSpot = (w: World, c: Cat): Spot | null => closest(w, c, w.spots.filter((s) => s.kind === 'litter'));

export function options(w: World, c: Cat): Option[] {
  const t = CATS[c.id].traits, n = c.needs, nap = isNapTime(c, w.hour), eve = w.daypart === 'Evening', night = w.isNight, out: Option[] = [];
  const low = NEEDS;
  const add = (kind: string, score: number, cool: number, make: () => CatAction | null): void => { if (score > 0 && w.cooled(c, `ai.${kind}`)) out.push({ kind, score, make, cool }); };
  const u = (k: keyof typeof NEEDS): number => urgency(n[k], low[k].low + (k === 'hunger' ? 12 * (t.foodie - 1) : 0), low[k].urgent);

  // Body
  add('toilet', u('toilet') * 1.25, 5, () => { if (n.toilet < 5 || (n.toilet < 22 && Math.random() < 0.1 * t.mischief && w.cooled(c, 'ai.accident'))) { w.setCool(c, 'ai.accident', 420); return A.accident(w, c); } const s = litterSpot(w, c); return s ? A.useLitter(w, c, s) : A.accident(w, c); });
  add('eat', u('hunger') * 1.1 + (t.foodie > 1.5 && n.hunger < 80 ? 0.45 : 0), 12, () => { const s = foodSpot(w, c); if (s) return A.eat(w, c, s); return begForFood(w, c); });
  add('drink', u('thirst') * 1.1, 12, () => { const s = waterSpot(w, c); return s ? A.drink(w, c, s) : null; });
  add('sleep', u('energy') * 1.05 + (nap ? 0.45 + 0.55 * t.lazy : 0) + (t.lazy > 1.5 && n.energy < 75 ? 0.3 : 0), nap ? 25 : 60, () => napSomewhere(w, c));
  add('groom', u('hygiene') * 0.95 + 0.22, 40, () => A.groom(w, c));

  // Company
  const friends = CAT_IDS.filter((i) => i !== c.id).map((i) => w.cats[i]).filter((o) => dist2(o.pos, c.pos) < 6 && !o.hidden && o.pos.y < 0.3);
  const awake = friends.filter((o) => o.state !== 'Sleep' && o.state !== 'Eat' && o.state !== 'Toilet' && o.state !== 'Drink');
  const calm = friends.filter((o) => o.state === 'Sleep' || o.state === 'Idle');
  if (calm.length) add('groomFriend', 0.32 * t.affectionate, 150, () => A.groomFriend(w, c, pick(calm)));
  if (awake.length && !nap) add('playCat', 0.38 * t.energetic * t.social * (n.energy / 100), 75, () => (Math.random() < 0.45 ? A.chase(w, c, pick(awake)) : A.playCat(w, c, pick(awake))));
  const people = HUMAN_IDS.map((i) => w.humans[i]).filter((h) => dist2(h.pos, c.pos) < 9 && (h.state !== 'Sleep' || Math.random() < 0.08));
  if (people.length) {
    const fav = people.sort((a, b) => c.rel[b.id] - c.rel[a.id] + rand(-25, 25))[0];
    add('rub', u('affection') * 0.9 + 0.3 * t.affectionate * (c.rel[fav.id] / 60), 55, () => A.rubHuman(w, c, fav.id));
    const moving = people.find((h) => h.speed > 0.3 || h.carry === 'mop');
    if (moving) add('follow', 0.34 * t.social * (moving.id === 'juwan' && c.id === 'simba' ? 2 : 1) * (c.rel[moving.id] / 50), 90, () => followHuman(w, c, moving.id));
  }

  // Fun and trouble
  const fun = 1 + (n.happiness < 50 ? 0.8 : 0) + (eve ? 0.35 : 0) - (night ? 0.25 : 0);
  const loose = [...w.props.values()].filter((p) => p.status === 'home' || p.status === 'displaced');
  const toys = loose.filter((p) => PROPS[p.type].toy && p.pos.y < 0.25 && dist2(p.pos, c.pos) < 9);
  if (toys.length && n.energy > 25) add('play', 0.42 * t.energetic * fun, 45, () => A.playToy(w, c, toys.sort((a, b) => dist2(a.pos, c.pos) - dist2(b.pos, c.pos))[Math.floor(Math.random() * Math.min(3, toys.length))]));
  const breakables = loose.filter((p) => p.status === 'home' && p.home.y > 0.35 && p.home.y < 1.15 && dist2(p.pos, c.pos) < 6);
  if (breakables.length) add('knock', 0.3 * t.mischief * fun, 130 / t.mischief, () => A.knock(w, c, pick(breakables)));
  const claws = w.spots.filter((s) => s.kind === 'scratch' && dist2(s.pos, c.pos) < 7);
  if (claws.length) add('scratch', 0.3 * t.mischief * fun, 110 / t.mischief, () => A.scratch(w, c, pick(claws)));
  const run = t.energetic > 1.3 && n.energy > 45;
  add('explore', 0.34 * t.curious + (night ? -0.1 : 0.05), 14, () => { const r = pick(ROOMS); return A.wander(w, c, rand(r.x0 + 0.5, r.x1 - 0.5), rand(r.z0 + 0.5, r.z1 - 0.5), run && Math.random() < 0.4); });
  add('window', 0.3 * t.curious * (night ? 0.5 : 1), 80, () => { const s = closest(w, c, w.spots.filter((x) => x.kind === 'window'), () => rand(0, 5)); return s ? A.sitAt(w, c, s, rand(8, 18)) : null; });
  add('perch', 0.26 * t.energetic, 70, () => { const s = closest(w, c, w.spots.filter((x) => x.kind === 'perch' && x.pos.y < 1.25), () => rand(0, 7)); return s ? A.sitAt(w, c, s, rand(4, 10)) : null; });
  // Each one has its own trick.
  if (c.id === 'bella') add('gap', 0.3, 110, () => { const g = nearGap(c, 5); return g ? squeeze(w, c, g) : null; });
  if (c.id === 'simba') add('high', 0.26, 150, () => { const s = closest(w, c, w.spots.filter((x) => x.furniture.startsWith('high.')), () => rand(0, 5)); return s ? A.sitAt(w, c, s, rand(6, 14)) : null; });
  add('box', 0.25 + (t.lazy > 1.4 ? 0.35 : 0) + (t.curious > 1.6 ? 0.12 : 0), 100, () => { const s = closest(w, c, w.spots.filter((x) => x.kind === 'hide' && (x.hideType === 'box' || t.curious > 1.6)), () => rand(0, 8)); if (!s) return null; return s.hideType === 'box' && t.lazy > 1.4 ? A.sitAt(w, c, s, rand(10, 20), 'loaf') : A.hide(w, c, s, rand(8, 16)); });
  if (c.room === 'garden' && !night) add('butterfly', 0.7 * t.energetic, 40, () => A.chaseButterfly(w, c, Math.floor(Math.random() * w.butterflies.length)));
  if (n.toilet > 15) add('rest', 0.33 + 0.15 * t.lazy, 8, () => ({ kind: 'rest', state: 'Idle', anim: pick(['sit', 'sit', 'loaf', 'idle'] as const), at: null, to: null, dur: rand(3, 8) }));
  add('rare', 0.05, 200, () => rare(w, c));
  return out;
}

function rare(w: World, c: Cat): CatAction {
  const r = pick([['tailChase', 'Tail chase', 2.8], ['sneeze', 'Tiny sneeze', 1.2]] as const);
  return { kind: 'rare', state: 'Play', anim: r[0], at: null, to: null, dur: r[2], start: () => { w.bus.emit('rareAnim', { cat: c.id, anim: r[1] }); if (r[0] === 'sneeze') w.bus.emit('sound', { name: 'sneeze', pos: c.pos }); } };
}
export function begForFood(w: World, c: Cat): CatAction | null {
  // A truly hungry cat has no respect for bedtime.
  const h = HUMAN_IDS.map((i) => w.humans[i]).filter((x) => x.state !== 'Sleep' || c.needs.hunger < 22).sort((a, b) => dist2(a.pos, c.pos) - dist2(b.pos, c.pos))[0];
  if (!h) return null;
  return { ...A.rubHuman(w, c, h.id), kind: 'beg', anim: 'meow', end: (d) => { if (d) { w.emote(c, 'fish'); w.bus.emit('meow', { cat: c.id, player: false, pos: c.pos }); h.cool.feedAsk = w.clock + 40; if (h.state === 'Sleep') { h.cool.woken = w.clock + 45; w.say(h, 'Okay, okay. I am up.', 'plain'); } } } };
}
export function napSpot(w: World, c: Cat): Spot | null {
  const t = CATS[c.id].traits;
  const near = HUMAN_IDS.map((i) => w.humans[i]).filter((h) => (h.state === 'Sleep' || h.state === 'WatchTV') && c.rel[h.id] > 45);
  return closest(w, c, w.spots.filter((s) => s.kind === 'sleep' && s.pos.y < 1.8 && (s.room !== 'garden' || !w.isNight)), (s) => rand(0, 5) - (s.comfort ?? 0.5) * 7 * t.lazy - (near.some((h) => dist2(h.pos, s.pos) < 1.6) ? 5 * t.affectionate : 0) + (sofaBusy(w, s) ? 20 : 0));
}
const sofaBusy = (w: World, s: Spot): boolean => HUMAN_IDS.some((h) => w.humans[h].seat && dist2(w.humans[h].pos, s.pos) < 0.34);
function napSomewhere(w: World, c: Cat): CatAction {
  const s = napSpot(w, c), long = isNapTime(c, w.hour) || c.needs.energy < 30;
  return A.sleep(w, c, s, long ? rand(28, 60) : rand(14, 26));
}
export function followHuman(w: World, c: Cat, id: HumanId, secs = 16): CatAction {
  const h = w.humans[id], t0 = w.clock;
  const a: CatAction = {
    kind: 'follow', state: 'Follow', anim: 'sit', at: null, to: null, track: () => h.pos, reach: 0.85, dur: 6, look: () => ({ x: h.pos.x, y: 1.2, z: h.pos.z }),
    start: () => { c.follow = id; },
    tick: () => { if (dist2(c.pos, h.pos) > 1.5 && w.clock - t0 < secs) { c.phase = 'go'; c.actT = 0; c.repath = 0; } return w.clock - t0 > secs; },
    end: () => { c.follow = null; w.rel(c, id, 1); w.need(c, 'affection', 6); },
  };
  return a;
}

/** Called every frame for cats the player is not controlling. */
export function thinkCat(w: World, c: Cat): void {
  const a = c.action;
  if (a) {
    // Only a genuinely urgent body need may interrupt, and only if this is not already it.
    if (w.clock < c.decideAt || c.arcs.length) return;
    c.decideAt = w.clock + 1;
    const n = c.needs, body = ['litter', 'accident', 'eat', 'drink', 'beg'];
    if (body.includes(a.kind)) return;
    if (n.toilet < 12 || (a.kind !== 'sleep' && (n.hunger < 8 || n.thirst < 8)) || (a.kind === 'sleep' && n.energy > 25 && (n.hunger < 16 || n.thirst < 16))) { choose(w, c, ['toilet', 'eat', 'drink']); }
    return;
  }
  if (w.clock < c.decideAt || c.arcs.length) { if (c.speed < 0.1) { c.state = 'Idle'; if (c.anim === 'walk' || c.anim === 'run' || c.anim === 'jump') c.anim = 'idle'; } return; }
  choose(w, c);
}
export function choose(w: World, c: Cat, only?: string[]): void {
  c.decideAt = w.clock + 0.8;
  const opts = options(w, c).filter((o) => !only || only.includes(o.kind)).map((o) => ({ ...o, score: o.score * rand(0.7, 1.3) })).sort((a, b) => b.score - a.score);
  for (const o of opts.slice(0, 4)) {
    const act = o.make(); if (!act) continue;
    A.setAction(w, c, act); w.setCool(c, `ai.${o.kind}`, o.cool * rand(0.8, 1.3));
    if (o.kind === 'eat') w.emote(c, 'fish'); else if (o.kind === 'drink') w.emote(c, 'drop'); else if (o.kind === 'toilet') w.emote(c, 'litter'); else if (o.kind === 'sleep') w.emote(c, 'zzz');
    return;
  }
}
