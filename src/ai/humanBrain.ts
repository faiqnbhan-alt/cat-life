import { CHAOS, RECOVERY } from '../config/balance';
import { HUMANS, type Activity } from '../config/humans';
import { CATS } from '../config/cats';
import { PROPS } from '../config/props';
import { ROOMS, ROOM_BY_ID } from '../environment/layout';
import { setAction, sitAt } from '../interactions/catActions';
import { angleTo, dist2, pick, rand, type Cat, type Human, type HumanTask, type World } from '../game/world';
import { CAT_IDS, HUMAN_IDS, type CatId, type Spot, type V3 } from '../game/types';
import { assign } from './humanRunner';
import { juwanWork } from './juwan';

const spotsOf = (w: World, kind: Spot['kind'], use?: Spot['use']): Spot[] => w.spots.filter((s) => s.kind === kind && s.humanApproach && (!use || s.use === use));
const freeSeat = (w: World, h: Human, list: Spot[]): Spot | null => {
  const free = list.filter((s) => !w.seatTaken(s, h.id) && !CAT_IDS.some((c) => dist2(w.cats[c].pos, s.pos) < 0.3 && w.cats[c].pos.y > 0.2));
  return free.length ? free.sort((a, b) => dist2(a.pos, h.pos) - dist2(b.pos, h.pos) + rand(-2, 2))[0] : null;
};
const inRange = (h: number, a: number, b: number): boolean => (a < b ? h >= a && h < b : h >= a || h < b);

/** What this person feels like doing at this hour. */
function activity(w: World, h: Human): Activity {
  const slot = HUMANS[h.id].schedule.find((s) => inRange(w.hour, s.from, s.to));
  if (!slot) return 'relax';
  const acts = slot.acts.filter(([a]) => a === 'sleep' || w.cooled(h, `act.${a}`)), sum = acts.reduce((n, a) => n + a[1], 0);
  if (!acts.length) return 'stroll';
  let r = Math.random() * sum; for (const [a, k] of acts) if ((r -= k) <= 0) return a;
  return acts[0][0];
}
export function plan(w: World, h: Human): HumanTask | null {
  const a = activity(w, h); w.setCool(h, `act.${a}`, a === 'sleep' ? 0 : rand(30, 60));
  return makeActivity(w, h, a);
}
export function makeActivity(w: World, h: Human, a: Activity): HumanTask | null {
  const cfg = HUMANS[h.id];
  switch (a) {
    case 'sleep': {
      const bed = spotsOf(w, 'humanBed').find((s) => s.owner === h.id);
      return bed ? { kind: 'sleep', state: 'Sleep', anim: 'sleep', pri: 20, seat: bed, dur: 9999, start: () => { h.say = null; }, tick: () => activity(w, h) !== 'sleep', end: (d) => { if (d) w.line(h, 'greet', 'happy'); } } : null;
    }
    case 'eat': {
      const s = freeSeat(w, h, spotsOf(w, 'humanSit', 'eat'));
      return s ? { kind: 'eat', state: 'Eat', anim: 'sitEat', pri: 12, seat: s, dur: rand(14, 22), tick: (dt) => { if (Math.random() < dt * 0.5) w.bus.emit('sound', { name: 'munch', pos: h.pos, vol: 0.5 }); } } : null;
    }
    case 'cook': { const s = spotsOf(w, 'stove')[0]; return { kind: 'cook', state: 'Interact', anim: 'cook', pri: 12, at: s.humanApproach, yaw: s.yaw, dur: rand(12, 20), tick: (dt) => { if (Math.random() < dt * 0.6) w.bus.emit('sound', { name: 'sizzle', pos: h.pos, vol: 0.5 }); } }; }
    case 'tv': { const s = freeSeat(w, h, spotsOf(w, 'humanSit', 'tv')); return s ? { kind: 'tv', state: 'WatchTV', anim: 'sitTV', pri: 8, seat: s, dur: rand(25, 45), start: () => { w.tvOn = true; } } : null; }
    case 'phone': {
      const s = Math.random() < 0.7 ? freeSeat(w, h, [...spotsOf(w, 'humanSit', 'tv'), ...spotsOf(w, 'humanSit', 'relax')]) : null;
      return { kind: 'phone', state: 'UsePhone', anim: s ? 'sitPhone' : 'phone', pri: 8, seat: s ?? undefined, at: s ? undefined : somewhere(w, h), dur: rand(14, 26), carry: 'phone' };
    }
    case 'relax': { const s = freeSeat(w, h, spotsOf(w, 'humanSit', 'relax')); return s ? { kind: 'relax', state: 'Sit', anim: 'sit', pri: 8, seat: s, dur: rand(16, 28) } : null; }
    case 'desk': { const s = freeSeat(w, h, spotsOf(w, 'humanSit', 'desk')); return s ? { kind: 'desk', state: 'Sit', anim: 'sitEat', pri: 14, seat: s, dur: rand(20, 35) } : null; }
    case 'wash': { const s = pick(spotsOf(w, 'sink')); return { kind: 'wash', state: 'Interact', anim: 'cook', pri: 10, at: s.humanApproach, yaw: s.yaw, dur: 6, start: () => w.bus.emit('sound', { name: 'tap', pos: s.pos }) }; }
    case 'stroll': case 'patrol': {
      const at = somewhere(w, h);
      return { kind: a, state: a === 'patrol' ? 'Investigate' : 'Idle', anim: a === 'patrol' ? 'investigate' : 'stand', pri: 6, at, dur: rand(2.5, 5), start: () => { if (a === 'patrol' && Math.random() < 0.35) w.line(h, 'chat'); } };
    }
    case 'chat': {
      const o = HUMAN_IDS.filter((i) => i !== h.id).map((i) => w.humans[i]).filter((x) => x.state !== 'Sleep' && (!x.task || x.task.pri < 30)).sort((p, q) => dist2(p.pos, h.pos) - dist2(q.pos, h.pos))[0];
      return o ? chat(w, h, o) : null;
    }
    case 'feed': return feed(w, h);
    case 'pet': { const c = petTarget(w, h); return c ? pet(w, h, c) : null; }
    case 'play': { const c = CAT_IDS.map((i) => w.cats[i]).filter((x) => x.state !== 'Sleep' && !x.hidden && x.pos.y < 0.3).sort((p, q) => dist2(p.pos, h.pos) - dist2(q.pos, h.pos))[0]; return c ? wand(w, h, c) : null; }
    case 'tidy': return tidy(w, h) ?? repair(w, h) ?? (cfg.traits.tidy > 1 ? { kind: 'dust', state: 'Clean', anim: 'cook', pri: 10, at: somewhere(w, h), dur: rand(5, 9), carry: 'cloth' } : null);
  }
}
const somewhere = (w: World, h: Human): { x: number; z: number } => { const r = pick(ROOMS.filter((q) => q.id !== 'garden' || !w.isNight)); for (let i = 0; i < 6; i++) { const p = w.nav.human.nearest(rand(r.x0 + 0.5, r.x1 - 0.5), rand(r.z0 + 0.5, r.z1 - 0.5)); if (p) return p; } return { x: h.pos.x, z: h.pos.z }; };

function chat(w: World, h: Human, o: Human): HumanTask {
  let turn = 0;
  return {
    kind: 'chat', state: 'Interact', anim: 'talk', pri: 9, track: () => o.pos, reach: 0.95, dur: 9, look: () => ({ x: o.pos.x, y: 1.4, z: o.pos.z }),
    start: () => { if (!o.task || o.task.pri < 12) { if (!o.seat) assign(w, o, { kind: 'chat', state: 'Interact', anim: 'talk', pri: 9, dur: 9, look: () => ({ x: h.pos.x, y: 1.4, z: h.pos.z }) }, true); } },
    tick: (_d, t) => { if (t > turn * 3) { w.line(turn % 2 ? o : h, 'chat', 'happy'); turn++; } return dist2(h.pos, o.pos) > 2.2; },
  };
}
export function feed(w: World, h: Human): HumanTask | null {
  const low = w.bowls.filter((b) => !b.endless && b.level < 65).sort((a, b) => a.level - b.level); if (!low.length) return null;
  const cab = w.spots.find((s) => s.furniture === 'food1') as Spot; const src = w.nav.human.nearest(5.9, 1.45) ?? cab.humanApproach;
  const fill = (i: number): HumanTask => ({
    kind: 'feed', state: 'FeedCats', anim: 'pet', pri: 35, at: low[i].spot.humanApproach, reach: 0.3, look: () => ({ x: low[i].spot.pos.x - 0.3, y: 0, z: low[i].spot.pos.z }), dur: 1.8, carry: 'food',
    tick: (dt) => { low[i].level = Math.min(100, low[i].level + 60 * dt); },
    end: (d) => { if (!d) return; low[i].level = 100; w.bus.emit('bowlFilled', { by: h.id, bowl: low[i].id }); w.bus.emit('sound', { name: low[i].kind === 'food' ? 'pour' : 'tap', pos: low[i].spot.pos }); },
    next: () => {
      if (low[i + 1]) return fill(i + 1);
      w.line(h, 'feed', 'happy'); for (const id of CAT_IDS) { const c = w.cats[id]; if (!w.isPlayer(id) && c.needs.hunger < 82 && c.state !== 'Sleep') { w.emote(c, 'fish'); c.cool['ai.eat'] = 0; if (!c.action || ['rest', 'explore', 'sit'].includes(c.action.kind)) { setAction(w, c, null); c.decideAt = w.clock + 0.2; } } } return null;
    },
  });
  return { kind: 'feedGet', state: 'FeedCats', anim: 'interact', pri: 35, at: src, dur: 1.6, next: () => fill(0) };
}
function petTarget(w: World, h: Human): Cat | null {
  return CAT_IDS.map((i) => w.cats[i]).filter((c) => !c.hidden && c.pos.y < 0.7 && dist2(c.pos, h.pos) < 8 && c.state !== 'Toilet' && c.state !== 'Eat').sort((a, b) => dist2(a.pos, h.pos) - a.rel[h.id] / 25 - (dist2(b.pos, h.pos) - b.rel[h.id] / 25))[0] ?? null;
}
export function pet(w: World, h: Human, c: Cat): HumanTask {
  let ok = true;
  return {
    kind: 'pet', state: 'PetCat', anim: 'pet', pri: 15, track: () => c.pos, reach: 0.52, dur: 3.6, look: () => c.pos,
    start: () => {
      const t = CATS[c.id].traits, r = c.rel[h.id], asleep = c.state === 'Sleep';
      ok = asleep || w.isPlayer(c.id) || r * t.affectionate > 28 + rand(0, 25);
      if (asleep && t.lazy > 1.4) { w.emote(c, 'zzz'); w.say(h, pick(['Out cold.', 'Not even a twitch.', `${CATS[c.id].name}? Hello?`]), 'happy'); return; }
      if (!ok) { w.emote(c, 'grump'); w.say(h, pick(['Okay, okay. Not in the mood.', 'Fine. Your loss.', 'Was it something I said?'])); if (!w.isPlayer(c.id)) c.decideAt = w.clock; return; }
      w.line(h, 'pet', 'happy'); w.emote(c, 'heart'); w.bus.emit('sound', { name: 'purr', pos: c.pos });
      if (!w.isPlayer(c.id) && !asleep) setAction(w, c, { kind: 'rest', state: 'Interact', anim: 'loaf', at: null, to: null, dur: 4 });
    },
    tick: (dt) => { if (!ok) return true; w.need(c, 'affection', (RECOVERY.petAffection / 3.6) * dt); w.need(c, 'happiness', (RECOVERY.petHappiness / 3.6) * dt); return dist2(c.pos, h.pos) > 1; },
    end: (d) => { if (d && ok) { w.rel(c, h.id, 3); w.bus.emit('petted', { cat: c.id, human: h.id, player: w.isPlayer(c.id) }); } },
  };
}
function wand(w: World, h: Human, c: Cat): HumanTask {
  return {
    kind: 'wand', state: 'Interact', anim: 'play', pri: 15, track: () => c.pos, reach: 1.0, dur: 7, carry: 'wand', look: () => c.pos,
    start: () => { w.line(h, 'call', 'happy'); if (w.isPlayer(c.id)) return; const lazy = CATS[c.id].traits.lazy > 1.2 && Math.random() < 0.6; if (lazy) { w.emote(c, 'grump'); return; } setAction(w, c, { kind: 'play', state: 'Play', anim: 'pounce', at: null, to: null, track: () => ({ x: h.pos.x + Math.sin(h.yaw) * 0.7, z: h.pos.z + Math.cos(h.yaw) * 0.7 }), reach: 0.3, dur: 6, look: () => ({ x: h.pos.x, y: 0.6, z: h.pos.z }) }); },
    tick: (dt) => { w.need(c, 'happiness', 2.4 * dt); return dist2(c.pos, h.pos) > 2; },
    end: (d) => { if (d) { w.rel(c, h.id, 3); w.bus.emit('interactedHuman', { cat: c.id, human: h.id, player: w.isPlayer(c.id), kind: 'wand' }); if (w.isPlayer(c.id)) w.bus.emit('played', { cat: c.id, player: true, toy: 'wand' }); } },
  };
}
/** Put a knocked object back where it lives. */
export function tidy(w: World, h: Human): HumanTask | null {
  const list = [...w.props.values()].filter((p) => p.status === 'displaced' && !PROPS[p.type].toy && w.clock - p.touched > 8 && p.pos.y > -1).sort((a, b) => dist2(a.pos, h.pos) - dist2(b.pos, h.pos));
  const p = list.find((q) => w.nav.human.nearest(q.pos.x, q.pos.z, 1.2)); if (!p) return null;
  const drop = (): void => { if (p.status === 'carried') { p.status = 'displaced'; p.pos = { x: h.pos.x, y: 0.2, z: h.pos.z }; p.reset = true; p.touched = w.clock; } if (h.carry === 'prop') h.carry = null; h.carryProp = null; };
  const back: HumanTask = {
    kind: 'tidyBack', state: 'Clean', anim: 'interact', pri: 18, at: w.nav.human.nearest(p.home.x, p.home.z) ?? undefined, look: () => p.home, dur: 0.9, carry: 'prop',
    end: (d) => { if (!d) { drop(); return; } p.status = 'home'; p.pos = { ...p.home }; p.hits = 0; p.counted = false; p.reset = true; h.carryProp = null; h.carry = null; w.addChaos(CHAOS.tidy); w.bus.emit('propTidied', { by: h.id, prop: p.id }); },
  };
  return { kind: 'tidy', state: 'Clean', anim: 'pet', pri: 18, track: () => p.pos, reach: 0.5, look: () => p.pos, dur: 1.1, tick: () => p.status !== 'displaced', end: (d) => { if (d && p.status === 'displaced') { p.status = 'carried'; h.carryProp = p.type; } }, next: () => (p.status === 'carried' ? back : null) };
}
export function repair(w: World, h: Human): HumanTask | null {
  const f = Object.entries(w.damage).filter(([, d]) => d >= 28).sort((a, b) => b[1] - a[1])[0]; if (!f) return null;
  const s = w.spots.find((q) => q.kind === 'scratch' && q.furniture === f[0]); if (!s?.humanApproach) return null;
  return {
    kind: 'repair', state: 'Clean', anim: 'clean', pri: 18, at: s.humanApproach, look: () => s.pos, dur: 6, carry: 'cloth', start: () => { if ((w.damage[f[0]] ?? 0) > 55) w.line(h, 'damage', 'cross'); },
    tick: (dt) => { w.damage[f[0]] = Math.max(0, (w.damage[f[0]] ?? 0) - 9 * dt); if (Math.random() < dt * 2) w.bus.emit('sound', { name: 'swish', pos: h.pos, vol: 0.4 }); },
    end: (d) => { if (!d) return; const sc = w.scars[f[0]]; if (sc) sc.splice(0, (w.damage[f[0]] ?? 0) < 12 ? 99 : Math.ceil(sc.length / 2)); w.addChaos(CHAOS.repair); w.line(h, 'proud', 'happy'); w.bus.emit('furnitureRepaired', { by: h.id, furniture: f[0] }); },
  };
}

// ---- Senses and reactions -------------------------------------------------
const alertness = (w: World, h: Human): number => HUMANS[h.id].traits.alert * (1 + w.chaos / 80);

/** Walk over, look around, and decide what to do about what is found. */
export function investigate(w: World, h: Human, pos: V3, cat: CatId | null): HumanTask {
  return {
    kind: 'investigate', state: 'Investigate', anim: 'investigate', pri: 30, at: w.nav.human.nearest(pos.x, pos.z) ?? undefined, reach: 0.8, run: w.chaos > CHAOS.alertAt, dur: 2.6, look: () => pos,
    next: () => {
      const m = w.messes.find((q) => !q.known && dist2(q, h.pos) < 2.5);
      if (m) { m.known = true; w.line(h, 'mess', 'shock'); return h.id === 'juwan' ? null : { kind: 'react', state: 'React', anim: 'react', pri: 30, dur: 1.8 }; }
      const c = cat ? w.cats[cat] : null;
      if (c && w.humanSees(h, c, 6, 3)) return scold(w, h, c);
      if (h.id !== 'juwan' && HUMANS[h.id].traits.tidy > 0.5) return tidy(w, h);
      return null;
    },
  };
}
export function scold(w: World, h: Human, c: Cat): HumanTask {
  const soft = c.rel[h.id] > 72 && Math.random() < 0.6;
  return {
    kind: 'scold', state: 'React', anim: soft ? 'wave' : 'scold', pri: 32, track: () => c.pos, reach: 0.95, dur: 2.2, look: () => c.pos,
    start: () => {
      if (soft) { w.say(h, pick(['I cannot stay mad at that face.', 'You are lucky you are cute.', 'Hmph. Come here, then.']), 'happy'); return; }
      w.line(h, 'scold', 'cross'); w.rel(c, h.id, -2.5); w.need(c, 'happiness', RECOVERY.scoldHappiness); w.emote(c, 'sweat'); w.bus.emit('humanScold', { human: h.id, cat: c.id, player: w.isPlayer(c.id) });
      if (!w.isPlayer(c.id) && c.action && ['scratch', 'knock', 'play', 'mop'].includes(c.action.kind)) { setAction(w, c, null); c.decideAt = w.clock + 0.8; }
    },
  };
}
export function wireSenses(w: World): void {
  w.bus.on('noise', ({ pos, loud, cat }) => {
    if (w.hs.phase === 'seek' && cat === w.player) w.hs.suspect = { x: pos.x, z: pos.z };
    const hear = HUMAN_IDS.map((i) => w.humans[i]).filter((h) => dist2(h.pos, pos) < loud * alertness(w, h) * (h.state === 'Sleep' ? 0.35 : 1)).sort((a, b) => dist2(a.pos, pos) - dist2(b.pos, pos));
    const senders = w.chaos > CHAOS.wildAt ? 2 : 1; let sent = 0;
    for (const h of hear) {
      if (sent >= senders) break;
      if (!w.cooled(h, 'investigate') || (h.task && h.task.pri >= 30)) continue;
      const wake = h.state === 'Sleep';
      if (assign(w, h, investigate(w, h, pos, cat))) { sent++; w.setCool(h, 'investigate', Math.max(7, 26 - w.chaos * 0.18)); w.say(h, wake ? 'Wha… what was that?' : pick(HUMANS[h.id].lines.noise), 'shock'); }
    }
  });
  const caught = (cat: CatId | null): void => {
    if (!cat) return; const c = w.cats[cat];
    for (const id of HUMAN_IDS) { const h = w.humans[id]; if (w.cooled(h, 'scold') && w.humanSees(h, c, 6, 1.4) && assign(w, h, scold(w, h, c))) { w.setCool(h, 'scold', Math.max(6, 20 - w.chaos * 0.13)); return; } }
  };
  w.bus.on('scratched', (e) => { if (e.type !== 'post' && e.type !== 'tree') caught(e.cat); else if (Math.random() < 0.3) { const h = HUMAN_IDS.map((i) => w.humans[i]).find((x) => w.humanSees(x, w.cats[e.cat], 5)); if (h && !h.say) { w.say(h, 'Yes! The post! Good!', 'happy'); w.rel(w.cats[e.cat], h.id, 1.5); } } });
  w.bus.on('knocked', (e) => caught(e.cat));
  w.bus.on('meow', (e) => {
    const c = w.cats[e.cat];
    const h = HUMAN_IDS.map((i) => w.humans[i]).filter((x) => x.state !== 'Sleep' && dist2(x.pos, e.pos) < 5).sort((a, b) => dist2(a.pos, e.pos) - dist2(b.pos, e.pos))[0];
    if (!h || w.hs.phase === 'seek' || w.hs.phase === 'count') return;
    if (c.needs.hunger < 45 && w.bowls.every((b) => b.kind !== 'food' || b.level < 20)) h.cool.feedAsk = w.clock + 40;
    if (w.cooled(h, 'meow') && (!h.task || h.task.pri < 14)) { w.setCool(h, 'meow', 12); w.line(h, c.rel[h.id] > 40 ? 'greet' : 'call', 'happy'); if (c.rel[h.id] > 45 && !h.seat && Math.random() < 0.7) assign(w, h, pet(w, h, c), true); }
  });
}
/** Calling a cat: each one answers in character. */
export function callCats(w: World, h: Human): void {
  w.line(h, 'call', 'happy');
  for (const id of CAT_IDS) {
    const c = w.cats[id], t = CATS[id].traits; if (w.isPlayer(id) || dist2(c.pos, h.pos) > 7) continue;
    if (c.state === 'Sleep' || t.lazy * 30 > c.rel[h.id] * t.affectionate) { w.emote(c, c.state === 'Sleep' ? 'zzz' : 'grump'); continue; }
    if (!c.action || ['rest', 'explore', 'sit', 'groom'].includes(c.action.kind)) { const s: Spot = { id: 'call', kind: 'perch', pos: { x: h.pos.x + rand(-0.5, 0.5), y: 0, z: h.pos.z + rand(-0.5, 0.5) }, yaw: angleTo(c.pos, h.pos), room: h.room, label: '', furniture: '' }; const at = w.nav.cat.nearest(s.pos.x, s.pos.z); if (at) { s.catApproach = at; s.pos = { x: at.x, y: 0, z: at.z }; setAction(w, c, { ...sitAt(w, c, s, 4), run: t.energetic > 1.3 }); w.emote(c, 'heart'); } }
  }
}

/** Called every frame. Chooses new work only when there is a reason to. */
export function thinkHuman(w: World, h: Human): void {
  const t = h.task;
  if (h.id === 'juwan' && juwanWork(w, h)) return;
  if ((h.cool.feedAsk ?? 0) > w.clock && (!t || t.pri < 30) && (h.state !== 'Sleep' || (h.cool.woken ?? 0) > w.clock)) { h.cool.feedAsk = 0; const f = feed(w, h); if (f) { assign(w, h, f, true); return; } }
  // Someone should notice empty bowls even when nobody asks.
  if ((!t || t.pri < 12) && h.state !== 'Sleep' && w.cooled(h, 'bowls')) { w.setCool(h, 'bowls', rand(12, 25)); if (HUMANS[h.id].schedule.some((s) => s.acts.some(([a]) => a === 'feed')) && w.bowls.some((b) => !b.endless && b.level < 18) && !HUMAN_IDS.some((i) => w.humans[i].task?.kind.startsWith('feed'))) { const f = feed(w, h); if (f) { assign(w, h, f, true); return; } } }
  // Notice messes on the way past.
  if (h.id !== 'juwan' && h.state !== 'Sleep' && (!t || t.pri < 30) && w.cooled(h, 'notice')) {
    w.setCool(h, 'notice', 1.5);
    const m = w.messes.find((q) => !q.known && dist2(q, h.pos) < 4.5 && w.col.canSee({ x: h.pos.x, y: 1.35, z: h.pos.z }, { x: q.x, y: q.y + 0.1, z: q.z }));
    if (m) { m.known = true; assign(w, h, { kind: 'react', state: 'React', anim: 'react', pri: 31, dur: 1.9, look: () => m, start: () => w.line(h, 'mess', 'shock') }, true); return; }
  }
  // Enough sleep for tonight, or a new bedtime.
  if (!t && w.cooled(h, 'plan')) { const n = plan(w, h); w.setCool(h, 'plan', 1.2); if (n) assign(w, h, n); else if (Math.random() < 0.25 && w.cooled(h, 'call')) { w.setCool(h, 'call', 70); callCats(w, h); } }
  else if (t && t.kind !== 'sleep' && t.pri < 12 && w.cooled(h, 'bedtime')) { w.setCool(h, 'bedtime', 10); if (activity(w, h) === 'sleep') { const n = makeActivity(w, h, 'sleep'); if (n) assign(w, h, n, true); } }
}
export const roomName = (id: keyof typeof ROOM_BY_ID): string => ROOM_BY_ID[id].name;
