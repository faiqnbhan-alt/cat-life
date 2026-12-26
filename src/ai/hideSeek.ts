import { HIDE_SEEK as K } from '../config/balance';
import type { P2 } from './nav';
import { HUMANS } from '../config/humans';
import { dist2, pick, rand, type Human, type HumanTask, type World } from '../game/world';
import { HUMAN_IDS, type HumanId, type Spot } from '../game/types';
import { count } from '../progression/progress';
import { assign, finish } from './humanRunner';

/** Hide and seek. `casual` games begin on their own when somebody notices that the
 *  player's cat has vanished; proper games start with a count. */
export function pickSeeker(w: World): HumanId {
  const up = HUMAN_IDS.filter((h) => w.humans[h].state !== 'Sleep' && w.humans[h].task?.kind !== 'j.clean');
  const list = up.length ? up : HUMAN_IDS; return list.sort((a, b) => dist2(w.humans[a].pos, w.cat.pos) - dist2(w.humans[b].pos, w.cat.pos))[0];
}
/** How long a cat can stay perfectly still, and how fast it gets its breath back. */
export const BREATH = { seconds: 4.4, refill: 0.3, gasp: 1.4 };
export const BELLS = 2;
export const hsActive = (w: World): boolean => w.hs.phase === 'count' || w.hs.phase === 'seek';

export function startHideSeek(w: World, seeker?: HumanId, casual = false): void {
  if (hsActive(w)) { if (casual || !w.hs.casual) return; stopHideSeek(w); } // A proper round beats somebody idly looking.
  const id = seeker ?? pickSeeker(w), h = w.humans[id];
  Object.assign(w.hs, { phase: casual ? 'seek' : 'count', seeker: id, t: casual ? K.seekSeconds * 0.6 : K.countSeconds, total: casual ? K.seekSeconds * 0.6 : K.seekSeconds, checked: [], suspect: null, seen: 0, casual, checks: 0, hint: '', breath: 1, still: false, gasp: 0, near: false, close: 0, looked: {}, bells: BELLS, bell: null });
  if (h.carry === 'prop') finish(w, h, false);
  if (casual) { assign(w, h, seekNext(w, h), true); w.line(h, 'search'); }
  else {
    let n = 0;
    assign(w, h, { kind: 'hs.count', state: 'Interact', anim: 'countdown', pri: 100, dur: 999, start: () => w.say(h, 'Ready or not…', 'happy'), tick: (_d, t) => { const s = Math.floor(t / 2.4); if (s > n) { n = s; w.say(h, `${n}…`, 'happy', 1.6); } } }, true);
  }
}
/** Pick the next place to look: near, unchecked, and nudged by anything heard. */
function choose(w: World, h: Human): Spot {
  const all = w.spots.filter((s) => s.kind === 'hide' && s.humanApproach), fresh = all.filter((s) => !w.hs.checked.includes(s.id)), list = fresh.length ? fresh : all;
  const wins = count(w.progress, 'hideWins'), clever = Math.min(0.32, 0.05 + wins * 0.018);
  const cat = w.cat;
  return list.map((s) => {
    let k = dist2(s.pos, h.pos) + rand(0, 7);
    if (w.hs.suspect) k = dist2(s.pos, w.hs.suspect) * 1.6 + rand(0, 2);
    if (cat.hidden && s.room === cat.hidden.room && Math.random() < clever) k -= 5;
    return [k, s] as const;
  }).sort((a, b) => a[0] - b[0])[0][1];
}
function seekNext(w: World, h: Human): HumanTask {
  const s = choose(w, h), seen = (): number => w.hs.looked[s.id] ?? 0, mine = (): boolean => w.cat.hidden === s; let still = 0, t0 = 0;
  return {
    kind: 'hs.seek', state: 'Search', anim: 'search', pri: 100, at: s.humanApproach, reach: 0.35, dur: K.checkSeconds, look: () => s.pos,
    start: () => { w.hs.suspect = null; w.hs.checks++; if (Math.random() < 0.5) w.line(h, 'search'); w.bus.emit('sound', { name: 'rustle', pos: s.pos }); },
    // Looking straight at you. Stay perfectly still for most of it and they see an empty box.
    tick: (dt) => { t0 += dt; w.hs.near = mine(); if (w.hs.still) still += dt; if (h.task && mine() && seen()) h.task.dur = K.checkSeconds * 1.45; },
    end: (d) => {
      w.hs.near = false; if (!d || w.hs.phase !== 'seek') return; w.hs.checked.push(s.id); if (!mine() && !(w.cat.hidden && dist2(w.cat.pos, s.pos) < 0.35)) return;
      const n = seen(); w.hs.looked[s.id] = n + 1; if (n > 1 || still < t0 * (n ? 0.8 : 0.7)) { found(w); return; }
      w.hs.close++; w.say(h, pick(['Hmm. Just a box of nothing.', 'I was sure I heard breathing.', 'Not here either…']), 'plain'); w.bus.emit('closeCall', { cat: w.player, seeker: h.id });
    },
    next: () => (w.hs.phase === 'seek' ? seekNext(w, h) : null),
  };
}
/** Bats a jingle ball across the room. Whoever is looking goes to see what rang. */
export function throwBell(w: World, yaw: number): boolean {
  const s = w.hs, c = w.cat; if (!hsActive(w) || s.bells < 1) return false;
  const dx = Math.sin(yaw), dz = Math.cos(yaw), eye = { x: c.pos.x, y: 0.7, z: c.pos.z }; let to: P2 | null = null;
  for (let d = Math.min(4.6, w.col.ray(eye, dx, 0, dz, 4.8, (b) => b.see) - 0.2); d > 0.3; d -= 0.15) { const q = { x: c.pos.x + dx * d, z: c.pos.z + dz * d }; if (w.nav.cat.ok(q.x, q.z)) { to = q; break; } }
  if (!to) { const q = w.nav.cat.nearest(c.pos.x, c.pos.z); if (!q) return false; to = q; }
  s.bells--; s.bell = { from: { x: c.pos.x, z: c.pos.z }, to, at: w.clock, dur: 0.4 + dist2(c.pos, to) * 0.13, rang: false }; w.bus.emit('sound', { name: 'pat', pos: c.pos }); return true;
}
function lure(w: World, h: Human, at: P2): void {
  const to = w.nav.human.nearest(at.x, at.z); if (!to) return;
  assign(w, h, { kind: 'hs.lured', state: 'Investigate', anim: 'investigate', pri: 100, at: to, reach: 0.35, run: true, dur: 2.8, look: () => ({ x: at.x, y: 0, z: at.z }), start: () => { w.hs.suspect = null; w.say(h, pick(['A bell? Clever.', 'Aha! Oh. Just a toy.', 'Who threw that?']), 'shock'); }, next: () => (w.hs.phase === 'seek' ? seekNext(w, h) : null) }, true);
}
/** Breath, the bell in the air, and loud paws. */
function sneaking(w: World, h: Human, dt: number): void {
  const s = w.hs, c = w.cat, want = w.input.hold && !!c.hidden && w.clock > s.gasp; s.still = want && s.breath > 0;
  if (s.still) { s.breath = Math.max(0, s.breath - dt / BREATH.seconds); if (s.breath <= 0) { s.still = false; s.gasp = w.clock + BREATH.gasp; s.breath = 0.05; w.emote(c, 'sweat'); w.bus.emit('sound', { name: 'sneeze', pos: c.pos }); w.noise(c.pos, 5, w.player, 'gasp'); } }
  else s.breath = Math.min(1, s.breath + dt * BREATH.refill);
  const b = s.bell; if (b && !b.rang && w.clock >= b.at + b.dur) { b.rang = true; w.bus.emit('sound', { name: 'jingle', pos: { x: b.to.x, y: 0.1, z: b.to.z } }); if (s.phase === 'seek' && dist2(h.pos, b.to) < 9 && h.task?.kind !== 'hs.chase') lure(w, h, b.to); }
  if (s.phase === 'seek' && !c.hidden && c.speed > 2.1 && c.grounded && w.cooled(c, 'loud')) { w.setCool(c, 'loud', 1.1); w.noise(c.pos, 5.5, w.player, 'running'); if (dist2(h.pos, c.pos) < 5.5 && h.task?.kind === 'hs.seek' && h.phase === 'go') { s.suspect = { x: c.pos.x, z: c.pos.z }; assign(w, h, seekNext(w, h), true); } }
}
function found(w: World): void {
  const h = w.humans[w.hs.seeker]; w.hs.phase = 'lost'; w.setCool(w.cat, 'missing', 150); w.line(h, 'found', 'happy');
  if (h.task) finish(w, h, false);
  assign(w, h, { kind: 'hs.end', state: 'React', anim: 'wave', pri: 50, dur: 3, look: () => w.cat.pos }, true);
  w.rel(w.cat, h.id, 2); w.bus.emit('hideLost', { cat: w.player, seeker: h.id });
}
function escaped(w: World): void {
  const h = w.humans[w.hs.seeker]; w.hs.phase = 'won'; w.setCool(w.cat, 'missing', 150); w.line(h, 'lost', 'shock');
  if (h.task) finish(w, h, false);
  assign(w, h, { kind: 'hs.end', state: 'React', anim: 'despair', pri: 50, dur: 3 }, true);
  w.rel(w.cat, h.id, 3); w.bus.emit('hideWon', { cat: w.player, seeker: h.id, close: w.hs.close });
}
export function stopHideSeek(w: World): void {
  if (!hsActive(w)) return; w.hs.phase = 'off'; const h = w.humans[w.hs.seeker]; if (h.task?.kind.startsWith('hs.')) finish(w, h, false);
}
export function stepHideSeek(w: World, dt: number): void {
  const s = w.hs;
  if (!hsActive(w)) {
    // Somebody misses you if you stay hidden for a while.
    const c = w.cat;
    if (w.controlled && c.hidden && s.phase === 'off' && c.actT > 9 && w.cooled(c, 'missing')) {
      w.setCool(c, 'missing', 150);
      const h = HUMAN_IDS.map((i) => w.humans[i]).filter((x) => x.state !== 'Sleep' && (!x.task || x.task.pri < 30)); if (!h.length) return;
      const who = pick(h); startHideSeek(w, who.id, true);
      w.bus.emit('funnyEvent', { id: 'missing', title: `${HUMANS[who.id].name} is looking for you`, text: 'Stay hidden until the time runs out.' });
    }
    return;
  }
  s.t -= dt; const h = w.humans[s.seeker]; sneaking(w, h, dt); if (s.phase !== 'seek' && s.phase !== 'count') return;
  if (s.phase === 'count') {
    s.hint = w.cat.hidden ? 'Good spot. Wait here.' : 'Find a hiding place and press hide.';
    if (s.t <= 0) { s.phase = 'seek'; s.t = s.total; if (h.task) finish(w, h, false); assign(w, h, { kind: 'hs.look', state: 'Search', anim: 'investigate', pri: 100, dur: 2.2, next: () => (w.hs.phase === 'seek' ? seekNext(w, h) : null) }, true); w.say(h, 'Here I come!', 'happy'); }
    return;
  }
  if (!h.task?.kind.startsWith('hs.')) assign(w, h, seekNext(w, h), true);
  const sees = w.humanSees(h, w.cat, K.sightRange, K.fov);
  s.seen = sees ? s.seen + dt * (dist2(h.pos, w.cat.pos) < 2 ? 2 : 1) : Math.max(0, s.seen - dt * 0.7);
  const d = dist2(h.pos, w.cat.pos);
  // A glimpse is enough to give chase. Lose them and they search where they last saw you.
  if (sees && h.task?.kind !== 'hs.chase') { w.line(h, 'call', 'happy'); assign(w, h, { kind: 'hs.chase', state: 'Search', anim: 'investigate', pri: 100, track: () => w.cat.pos, reach: 0.7, run: true, dur: 0.3, look: () => w.cat.pos, next: () => (w.hs.phase === 'seek' ? seekNext(w, h) : null) }, true); }
  if (h.task?.kind === 'hs.chase' && s.seen <= 0) { s.suspect = { x: w.cat.pos.x + rand(-1, 1), z: w.cat.pos.z + rand(-1, 1) }; assign(w, h, seekNext(w, h), true); }
  s.hint = sees ? 'You have been spotted. Break line of sight!' : !w.cat.hidden ? (w.cat.speed > 2.1 ? 'Running is loud. Crouch and creep instead.' : 'You are out in the open. Hide!') : s.near ? 'Looking right at you. Hold your breath!' : s.looked[w.cat.hidden.id] ? 'That was close. Time for a new place?' : d < 1.8 ? 'Very close. Not a whisker.' : d < 4 ? 'Footsteps nearby.' : 'All quiet.';
  if (s.seen > 1.5 || (sees && d < 0.85)) { found(w); return; }
  if (s.t <= 0) escaped(w);
}
