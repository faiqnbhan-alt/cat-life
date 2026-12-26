import { HIDE_SEEK as K } from '../config/balance';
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
export const hsActive = (w: World): boolean => w.hs.phase === 'count' || w.hs.phase === 'seek';

export function startHideSeek(w: World, seeker?: HumanId, casual = false): void {
  if (hsActive(w)) { if (casual || !w.hs.casual) return; stopHideSeek(w); } // A proper round beats somebody idly looking.
  const id = seeker ?? pickSeeker(w), h = w.humans[id];
  Object.assign(w.hs, { phase: casual ? 'seek' : 'count', seeker: id, t: casual ? K.seekSeconds * 0.6 : K.countSeconds, total: casual ? K.seekSeconds * 0.6 : K.seekSeconds, checked: [], suspect: null, seen: 0, casual, checks: 0, hint: '' });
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
  const s = choose(w, h);
  return {
    kind: 'hs.seek', state: 'Search', anim: 'search', pri: 100, at: s.humanApproach, reach: 0.35, dur: K.checkSeconds, look: () => s.pos,
    start: () => { w.hs.suspect = null; w.hs.checks++; if (Math.random() < 0.5) w.line(h, 'search'); w.bus.emit('sound', { name: 'rustle', pos: s.pos }); },
    end: (d) => { if (!d || w.hs.phase !== 'seek') return; w.hs.checked.push(s.id); if (w.cat.hidden === s || (w.cat.hidden && dist2(w.cat.pos, s.pos) < 0.35)) found(w); },
    next: () => (w.hs.phase === 'seek' ? seekNext(w, h) : null),
  };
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
  w.rel(w.cat, h.id, 3); w.bus.emit('hideWon', { cat: w.player, seeker: h.id });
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
  s.t -= dt; const h = w.humans[s.seeker];
  if (s.phase === 'count') {
    s.hint = w.cat.hidden ? 'Good spot. Stay still.' : 'Find a hiding place and press hide.';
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
  s.hint = sees ? 'You have been spotted. Break line of sight!' : !w.cat.hidden ? 'You are out in the open. Hide!' : d < 1.8 ? 'Very close. Not a whisker.' : d < 4 ? 'Footsteps nearby.' : 'All quiet.';
  if (s.seen > 1.5 || (sees && d < 0.85)) { found(w); return; }
  if (s.t <= 0) escaped(w);
}
