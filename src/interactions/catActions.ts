import { CHAOS, PHYSICS, RECOVERY } from '../config/balance';
import { PROPS } from '../config/props';
import { CATS } from '../config/cats';
import { roomAt } from '../environment/layout';
import { angleTo, dist2, pick, rand, type Cat, type CatAction, type Human, type PropState, type World } from '../game/world';
import type { HumanId, Mess, Spot, V3 } from '../game/types';
import { strokeFactor } from '../game/care';

/** Factories for everything a cat can do. Used by the AI and by the player. */
const above = (p: V3, y = 0.15): V3 => ({ x: p.x, y: p.y + y, z: p.z });
/** A place at a friend's side, close enough to reach with the nose. */
const beside = (w: World, c: Cat, o: Cat): { x: number; z: number } => {
  const gap = 0.16 * CATS[o.id].scale + 0.27 * CATS[c.id].scale, at = (s: number): { x: number; z: number } => ({ x: o.pos.x + Math.cos(o.yaw) * s * gap, z: o.pos.z - Math.sin(o.yaw) * s * gap });
  const [p, q] = [at(1), at(-1)].sort((a, b) => dist2(a, c.pos) - dist2(b, c.pos)); return w.nav.cat.ok(p.x, p.z) ? p : w.nav.cat.ok(q.x, q.z) ? q : w.nav.cat.nearest(p.x, p.z) ?? p;
};

export function eat(w: World, c: Cat, s: Spot): CatAction {
  const bowl = w.bowlAt(s.furniture); let ate = 0, snd = 0;
  return {
    kind: 'eat', state: 'Eat', anim: 'eat', at: s.catApproach ?? null, to: { ...s.pos }, yaw: s.yaw, dur: RECOVERY.eatSeconds, spot: s,
    tick: (dt) => {
      if (!bowl || bowl.level <= 0) return true;
      const bite = Math.min(bowl.level, RECOVERY.bowlPerSecond * dt); bowl.level -= bite; ate += bite;
      w.need(c, 'hunger', (bite / RECOVERY.bowlPerSecond) * RECOVERY.eatPerSecond); w.need(c, 'toilet', -RECOVERY.eatToilet * dt * 1.5);
      if ((snd -= dt) <= 0) { snd = 0.42; w.bus.emit('sound', { name: 'crunch', pos: c.pos }); }
      return c.needs.hunger >= 100;
    },
    end: () => { if (ate > 5) { c.stats.meals = (c.stats.meals ?? 0) + 1; w.emote(c, 'heart'); w.bus.emit('ate', { cat: c.id, player: w.isPlayer(c.id) }); } },
  };
}
export function drink(w: World, c: Cat, s: Spot): CatAction {
  const bowl = w.bowls.find((b) => b.spot === s); let drank = 0, snd = 0;
  return {
    kind: 'drink', state: 'Drink', anim: 'drink', at: s.catApproach ?? null, to: { ...s.pos }, yaw: s.yaw, dur: RECOVERY.drinkSeconds, spot: s,
    tick: (dt) => {
      if (!bowl || bowl.level <= 0) return true;
      if (!bowl.endless) bowl.level = Math.max(0, bowl.level - RECOVERY.waterPerSecond * dt); drank += dt;
      w.need(c, 'thirst', RECOVERY.drinkPerSecond * dt); w.need(c, 'toilet', -RECOVERY.drinkToilet * dt * 1.5);
      if ((snd -= dt) <= 0) { snd = 0.3; w.bus.emit('sound', { name: 'lap', pos: c.pos }); }
      return c.needs.thirst >= 100;
    },
    end: () => { if (drank > 0.8) { c.stats.drinks = (c.stats.drinks ?? 0) + 1; w.bus.emit('drank', { cat: c.id, player: w.isPlayer(c.id) }); } },
  };
}
export function sleep(w: World, c: Cat, s: Spot | null, secs: number, unusual = false): CatAction {
  const comfort = s?.comfort ?? 0.45, at = s ? s.pos : c.pos; let t0 = 0, yawned = false, told = false;
  const back = CATS[c.id].traits.lazy > 1.2 ? Math.random() < 0.3 : Math.random() < 0.1;
  const curl: CatAction['anim'] = back ? 'sleepBack' : 'sleep';
  return {
    kind: 'sleep', state: 'Sleep', anim: 'stretch', at: s?.catApproach ?? null, to: s ? { ...s.pos } : null, yaw: s?.yaw, dur: secs, spot: s ?? undefined, hold: true,
    tick: (dt, t) => {
      if (c.action) c.action.anim = t < 1.2 ? 'stretch' : t < 2.4 ? 'yawn' : curl;
      if (t > 1.2 && !yawned) { yawned = true; w.bus.emit('sound', { name: 'yawn', pos: c.pos }); }
      if (t < 2.4) return false;
      t0 += dt; w.need(c, 'energy', RECOVERY.sleepPerSecond * (0.6 + comfort * 0.6) * dt); w.need(c, 'happiness', comfort * 0.4 * dt);
      if (!told && t0 > 3) {
        told = true; c.stats.naps = (c.stats.naps ?? 0) + 1;
        if (back) w.bus.emit('rareAnim', { cat: c.id, anim: 'Belly-up snooze' });
        w.bus.emit('slept', { cat: c.id, player: w.isPlayer(c.id), spot: s?.id ?? `floor-${roomAt(at.x, at.z)}`, room: roomAt(at.x, at.z), unusual });
      }
      return c.needs.energy >= 100 && t > 8 && !w.isPlayer(c.id);
    },
    end: () => { if (t0 > 5) c.oneShot = { anim: 'stretch', until: w.clock + 1.1 }; },
  };
}
export function groom(w: World, c: Cat): CatAction {
  const scratchy = Math.random() < 0.3;
  return {
    kind: 'groom', state: 'Groom', anim: scratchy ? 'groomScratch' : 'groom', at: null, to: null, dur: RECOVERY.groomSeconds, hold: true,
    tick: (dt, t) => { w.need(c, 'hygiene', RECOVERY.groomPerSecond * dt); if (c.action && t > RECOVERY.groomSeconds * 0.55) c.action.anim = 'groom'; return c.needs.hygiene >= 100 && t > 2; },
    end: (done) => { if (done) { c.stats.grooms = (c.stats.grooms ?? 0) + 1; w.bus.emit('groomed', { cat: c.id, player: w.isPlayer(c.id) }); } },
  };
}
export function groomFriend(w: World, c: Cat, o: Cat): CatAction {
  return {
    kind: 'groomFriend', state: 'Interact', anim: 'eat', at: null, to: null, track: () => beside(w, c, o), reach: 0.12, dur: 4, look: () => above(o.pos),
    tick: (dt) => { w.need(o, 'hygiene', 8 * dt); w.need(o, 'affection', 3 * dt); w.need(c, 'affection', 3 * dt); return dist2(c.pos, o.pos) > 0.9; },
    end: (done) => { if (!done) return; w.emote(o, 'heart'); w.emote(c, 'heart'); w.bus.emit('groomed', { cat: c.id, player: w.isPlayer(c.id), other: o.id }); w.bus.emit('catSocial', { cat: c.id, other: o.id, player: w.isPlayer(c.id), kind: 'groom' }); },
  };
}
export function scratch(w: World, c: Cat, s: Spot): CatAction {
  const type = s.scratchType ?? 'post', harmless = type === 'post' || type === 'tree'; let snd = 0;
  return {
    kind: 'scratch', state: 'Scratch', anim: 'scratch', at: s.catApproach ?? null, to: { ...s.pos }, yaw: s.yaw, dur: 2.4, spot: s,
    tick: (dt) => { if ((snd -= dt) <= 0) { snd = 0.28; w.bus.emit('sound', { name: 'scratch', pos: c.pos }); if (!harmless) w.noise(c.pos, 3, c.id, 'scratch'); } },
    end: (done) => {
      if (!done) return;
      w.need(c, 'happiness', RECOVERY.scratchHappiness); c.stats.scratches = (c.stats.scratches ?? 0) + 1;
      if (!harmless) {
        const before = w.damage[s.furniture] ?? 0, now = Math.min(100, before + 14); w.damage[s.furniture] = now;
        const flat = type === 'carpet', sc = (w.scars[s.furniture] ??= []);
        const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
        sc.push({ x: s.pos.x + fx * (flat ? 0.15 : 0.165) + rand(-0.1, 0.1) * Math.abs(fz), y: flat ? 0.026 : rand(0.18, 0.36), z: s.pos.z + fz * (flat ? 0.15 : 0.165) + rand(-0.1, 0.1) * Math.abs(fx), yaw: s.yaw });
        if (sc.length > 8) sc.shift();
        w.addChaos(CHAOS.scratch);
        if (before < 55 && now >= 55) w.addMess('fluff', s.pos.x + rand(-0.15, 0.15) - fx * 0.12, s.pos.z + rand(-0.15, 0.15) - fz * 0.12, c.id, w.isPlayer(c.id));
      }
      w.bus.emit('scratched', { cat: c.id, player: w.isPlayer(c.id), furniture: s.furniture, type, damage: w.damage[s.furniture] ?? 0, pos: { ...s.pos } });
    },
  };
}
export function useLitter(w: World, c: Cat, s: Spot): CatAction {
  return {
    kind: 'litter', state: 'Toilet', anim: 'toilet', at: s.catApproach ?? null, to: { ...s.pos }, yaw: s.yaw, dur: 3.4, spot: s,
    end: (done) => { if (!done) return; c.needs.toilet = 100; c.stats.litter = (c.stats.litter ?? 0) + 1; w.emote(c, 'sparkle'); w.bus.emit('sound', { name: 'dig', pos: c.pos }); w.bus.emit('litterUsed', { cat: c.id, player: w.isPlayer(c.id) }); },
  };
}
export function accident(w: World, c: Cat): CatAction {
  return {
    kind: 'accident', state: 'Toilet', anim: 'toilet', at: null, to: null, dur: 2.8,
    end: (done) => {
      if (!done) return; c.needs.toilet = 100; w.need(c, 'hygiene', RECOVERY.dirtyHygiene);
      w.addMess(Math.random() < 0.65 ? 'poop' : 'puddle', c.pos.x - Math.sin(c.yaw) * 0.22, c.pos.z - Math.cos(c.yaw) * 0.22, c.id, w.isPlayer(c.id), w.col.ground(c.pos.x - Math.sin(c.yaw) * 0.22, c.pos.z - Math.cos(c.yaw) * 0.22, 0.05, c.pos.y + 0.1));
      w.emote(c, 'sweat');
    },
  };
}
/** Hit an object with a paw. The physics layer applies the push. */
export function swatNow(w: World, c: Cat, p: PropState, power = 1): void {
  const d = PROPS[p.type], a = angleTo(c.pos, p.pos), k = PHYSICS.swatImpulse * power * Math.min(1, 0.35 + 0.25 / Math.max(0.05, d.mass)) * Math.min(d.mass, 0.9);
  p.lastCat = c.id; p.lastPlayer = w.isPlayer(c.id); p.touched = w.clock;
  p.impulses.push({ x: Math.sin(a) * k * 1.6, y: k * (d.toy ? 1.1 : 0.55), z: Math.cos(a) * k * 1.6 });
}
export function knock(w: World, c: Cat, p: PropState): CatAction {
  let hit = 0; const high = p.pos.y > 0.35, drop = angleTo(c.pos, p.pos);
  return {
    kind: 'knock', state: 'Interact', anim: 'interact', at: null, to: high ? perchBeside(w, p) : null, track: high ? undefined : () => p.pos, reach: 0.34, yaw: high ? undefined : drop, dur: 1.7, look: () => p.pos,
    tick: (_dt, t) => { c.yaw = angleTo(c.pos, p.pos); if (t > 0.45 && hit === 0) { hit = 1; w.bus.emit('sound', { name: 'pat', pos: c.pos }); swatNow(w, c, p, 0.4); } if (t > 1.15 && hit === 1) { hit = 2; w.bus.emit('sound', { name: 'pat', pos: c.pos }); swatNow(w, c, p, 1.15); } },
    end: (done) => { if (done) w.need(c, 'happiness', RECOVERY.knockHappiness); },
  };
}
/** Standing room on the same surface as an object. */
function perchBeside(w: World, p: PropState): V3 {
  const base = p.home.y - 0.02;
  for (const r of [0.26, 0.34, 0.2]) for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, x = p.pos.x + Math.sin(a) * r, z = p.pos.z + Math.cos(a) * r, g = w.col.ground(x, z, 0.03, base + 0.1);
    if (g > 0.3 && Math.abs(g - (p.pos.y)) < 0.25) return { x, y: g, z };
  }
  return { x: p.pos.x, y: w.col.ground(p.pos.x, p.pos.z, 0.03, base + 0.1), z: p.pos.z };
}
export function playToy(w: World, c: Cat, p: PropState): CatAction {
  let next = 0, hits = 0; const t0 = w.clock;
  return {
    kind: 'play', state: 'Play', anim: 'play', at: null, to: null, track: () => p.pos, reach: 0.36, dur: 30, run: true, look: () => p.pos,
    tick: (dt) => {
      const t = w.clock - t0; p.chased = w.clock; w.need(c, 'happiness', (RECOVERY.playHappiness / 6) * dt); w.need(c, 'energy', -0.7 * dt);
      const d = dist2(c.pos, p.pos);
      if (d > 0.5) { c.phase = 'go'; c.repath = 0; return false; }
      c.yaw = angleTo(c.pos, p.pos);
      if (t > next) { next = t + rand(0.7, 1.2); hits++; if (c.action) c.action.anim = hits % 3 === 0 ? 'pounce' : 'play'; swatNow(w, c, p, 0.75); w.bus.emit('sound', { name: 'pat', pos: c.pos }); }
      return hits >= 5 || t > 14;
    },
    end: () => { if (hits >= 1) { c.stats.plays = (c.stats.plays ?? 0) + 1; w.bus.emit('played', { cat: c.id, player: w.isPlayer(c.id), toy: p.type }); } },
  };
}
export function playCat(w: World, c: Cat, o: Cat): CatAction {
  return {
    kind: 'playCat', state: 'Play', anim: 'pounce', at: null, to: null, track: () => o.pos, reach: 0.78, run: true, dur: 3.2, look: () => above(o.pos),
    start: () => {
      w.emote(c, 'bang');
      const lazy = CATS[o.id].traits.lazy > 1.2 && Math.random() < 0.55;
      if (w.isPlayer(o.id)) return;
      if (lazy || o.state === 'Sleep') w.emote(o, 'grump');
      else if (!o.action || o.action.kind !== 'playCat') setAction(w, o, { kind: 'playCat', state: 'Play', anim: 'pounce', at: null, to: null, dur: 3.2, look: () => above(c.pos), tick: () => { o.yaw = angleTo(o.pos, c.pos); w.need(o, 'happiness', 0.05); } });
    },
    tick: (dt) => { w.need(c, 'happiness', 3.5 * dt); w.need(o, 'happiness', 2 * dt); return dist2(c.pos, o.pos) > 1.4; },
    end: (done) => { if (!done) return; w.need(c, 'affection', RECOVERY.catSocialAffection); w.need(o, 'affection', RECOVERY.catSocialAffection); w.bus.emit('played', { cat: c.id, player: w.isPlayer(c.id), toy: 'friend', withCat: o.id }); w.bus.emit('catSocial', { cat: c.id, other: o.id, player: w.isPlayer(c.id), kind: 'play' }); },
  };
}
export function chase(w: World, c: Cat, o: Cat): CatAction {
  return {
    kind: 'chase', state: 'Run', anim: 'pounce', at: null, to: null, track: () => o.pos, reach: 0.74, run: true, dur: 0.9, look: () => above(o.pos),
    end: (done) => { if (done) { w.need(c, 'happiness', 12); w.need(o, 'happiness', 8); w.bus.emit('catSocial', { cat: c.id, other: o.id, player: w.isPlayer(c.id), kind: 'chase' }); } },
  };
}
export function hide(w: World, c: Cat, s: Spot, secs: number): CatAction {
  return {
    kind: 'hide', state: 'Hide', anim: 'hide', at: s.catApproach ?? null, to: { ...s.pos }, yaw: s.yaw, dur: secs, spot: s, hold: true, run: w.hs.phase === 'count',
    start: () => { c.hidden = s; w.bus.emit('hid', { cat: c.id, player: w.isPlayer(c.id), spot: s.id, type: s.hideType ?? 'behindFurniture' }); },
    end: () => { c.hidden = null; },
  };
}
export function sitAt(w: World, c: Cat, s: Spot, secs: number, anim: CatAction['anim'] = 'sit'): CatAction {
  return { kind: 'sit', state: 'Idle', anim, at: s.catApproach ?? null, to: { ...s.pos }, yaw: s.yaw, dur: secs, spot: s, hold: true, tick: (dt) => { w.need(c, 'happiness', (s.kind === 'window' ? 1.6 : 0.7) * dt); w.need(c, 'energy', 0.35 * dt); } };
}
export function wander(w: World, c: Cat, x: number, z: number, run = false): CatAction {
  return { kind: 'explore', state: 'Explore', anim: Math.random() < 0.5 ? 'idle' : 'sit', at: w.nav.cat.nearest(x, z), to: null, dur: rand(1.2, 3.5), run, end: (d) => { if (d) w.need(c, 'happiness', 5); } };
}
const near = (w: World, c: Cat, h: Human): { x: number; z: number } => { const a = angleTo(h.pos, c.pos); return w.nav.cat.nearest(h.pos.x + Math.sin(a) * 0.45, h.pos.z + Math.cos(a) * 0.45) ?? h.pos; };
export function rubHuman(w: World, c: Cat, id: HumanId): CatAction {
  const h = w.humans[id];
  return {
    kind: 'rub', state: 'Interact', anim: 'interact', at: null, to: null, track: () => near(w, c, h), reach: 0.3, dur: 2.6, look: () => above(h.pos, 1.1),
    start: () => { w.bus.emit('sound', { name: 'purr', pos: c.pos }); },
    tick: () => { c.yaw = angleTo(c.pos, h.pos) + 0.7; return dist2(c.pos, h.pos) > 1.2; },
    end: (done) => {
      if (!done) return;
      const love = CATS[c.id].traits.affectionate; w.need(c, 'affection', RECOVERY.rubAffection); w.rel(c, id, 2.5 * love);
      let kind = 'rub';
      if (h.carry === 'phone' || h.state === 'UsePhone') { kind = 'phone'; w.addChaos(CHAOS.disturb / 2); w.line(h, 'interrupt', 'happy'); }
      else if (h.state === 'Sleep') { kind = 'wake'; w.addChaos(CHAOS.disturb); w.say(h, 'Mmf… five more minutes…', 'plain'); }
      else if (c.rel[id] > 25 && h.state !== 'Clean') { w.line(h, id === 'juwan' && c.rel[id] < 45 ? 'greet' : 'pet', 'happy'); petBack(w, h, c); }
      else w.line(h, 'greet');
      w.emote(c, 'heart'); w.bus.emit('interactedHuman', { cat: c.id, human: id, player: w.isPlayer(c.id), kind });
    },
  };
}
/** The person answers a rub with a quick stroke, if they are free. */
function petBack(w: World, h: Human, c: Cat): void {
  const k = strokeFactor(c); w.need(c, 'affection', RECOVERY.petAffection * 0.6 * k); w.need(c, 'happiness', RECOVERY.petHappiness * k); if (k < 1) w.say(h, pick(['Sweet cat. Needs a wash, though.', 'What did you roll in?']), 'happy');
  w.bus.emit('petted', { cat: c.id, human: h.id, player: w.isPlayer(c.id) });
  if (!h.seat && h.speed < 0.1 && (!h.task || h.task.pri < 30)) { h.yaw = angleTo(h.pos, c.pos); h.anim = 'pet'; }
}
export function stealMop(w: World, c: Cat): CatAction {
  const j = w.humans.juwan;
  return {
    kind: 'mop', state: 'Play', anim: 'play', at: null, to: null, track: () => near(w, c, j), reach: 0.36, run: true, dur: 2.4, look: () => above(j.pos, 0.3),
    start: () => { if (j.carry !== 'mop') return; j.cool.interrupted = w.clock + 3.6; w.line(j, 'interrupt', 'cross'); w.addChaos(CHAOS.disturb); w.bus.emit('equipmentPlayed', { cat: c.id, player: w.isPlayer(c.id) }); w.rel(c, 'juwan', -1); },
    tick: () => { c.yaw = angleTo(c.pos, j.pos); return dist2(c.pos, j.pos) > 1.4; },
    end: (done) => { if (done) { w.need(c, 'happiness', 12); w.bus.emit('played', { cat: c.id, player: w.isPlayer(c.id), toy: 'mop' }); w.bus.emit('interactedHuman', { cat: c.id, human: 'juwan', player: w.isPlayer(c.id), kind: 'mop' }); } },
  };
}
/** Cats can help too, in their own way: digging and pawing at the spot until it is gone. */
export function buryMess(w: World, c: Cat, m: Mess): CatAction {
  return {
    kind: 'bury', state: 'Interact', anim: 'play', at: null, to: null, track: () => m, reach: 0.4, dur: 4.5, look: () => ({ x: m.x, y: m.y, z: m.z }),
    tick: (dt) => { c.yaw = angleTo(c.pos, m); m.progress = Math.min(1, m.progress + dt / 4); w.need(c, 'hygiene', -1.5 * dt); if (Math.random() < dt * 4) w.bus.emit('sound', { name: 'dig', pos: c.pos, vol: 0.5 }); return m.progress >= 1 || !w.messes.includes(m); },
    end: () => { if (m.progress >= 1 && w.messes.includes(m)) { w.removeMess(m, 'player', true); w.emote(c, 'sparkle'); const j = w.humans.juwan; if (dist2(j.pos, c.pos) < 6 && j.state !== 'Sleep') { w.say(j, pick(['Did… did the cat just HELP?', 'I am going to cry.', 'Best cat. Officially.']), 'happy'); w.rel(c, 'juwan', 6); } } },
  };
}
export function chaseButterfly(w: World, c: Cat, i: number): CatAction {
  return { kind: 'butterfly', state: 'Play', anim: 'pounce', at: null, to: null, track: () => w.nav.cat.nearest(w.butterflies[i].x, w.butterflies[i].z) ?? c.pos, reach: 0.6, run: true, dur: 1.2, look: () => w.butterflies[i], end: (d) => { if (d) { w.need(c, 'happiness', 14); w.bus.emit('played', { cat: c.id, player: w.isPlayer(c.id), toy: 'butterfly' }); } } };
}
export function toggleTv(w: World, c: Cat, s: Spot): CatAction {
  return {
    kind: 'tv', state: 'Interact', anim: 'interact', at: s.catApproach ?? null, to: null, yaw: s.yaw, dur: 1.2, spot: s,
    end: (d) => { if (!d) return; w.tvOn = !w.tvOn; w.bus.emit('sound', { name: 'click', pos: s.pos }); for (const h of Object.values(w.humans)) if (h.state === 'WatchTV') { w.say(h, pick(['I was watching that!', 'Hey, the good part!', 'Who taught you that?']), 'cross'); w.addChaos(CHAOS.disturb); w.bus.emit('interactedHuman', { cat: c.id, human: h.id, player: w.isPlayer(c.id), kind: 'tv' }); } },
  };
}

/** Starts an action, ending whatever came before it. */
export function setAction(w: World, c: Cat, a: CatAction | null): void {
  const old = c.action; c.action = null;
  if (old && c.phase === 'do') old.end?.(false);
  if (old && c.hidden && old.kind === 'hide') c.hidden = null;
  c.action = a; c.phase = 'go'; c.actT = 0; c.path = null; c.pathI = 0; c.repath = 0; c.stuck = 0; c.crouch = false;
  if (a && !w.isPlayer(c.id)) w.setCool(c, a.kind, 0);
}
