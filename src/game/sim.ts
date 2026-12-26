import { CHAOS, MOVE, NEEDS, PHYSICS, TIME } from '../config/balance';
import { CATS } from '../config/cats';
import { PROPS } from '../config/props';
import { COLLECTIBLES, roomAt } from '../environment/layout';
import { stepCat } from '../ai/catRunner';
import { stepDoors } from '../environment/doors';
import { bodiesApart, poseOf, resolveBody, tailBlocked } from '../physics/body';
import { thinkCat } from '../ai/catBrain';
import { stepHuman } from '../ai/humanRunner';
import { thinkHuman, wireSenses } from '../ai/humanBrain';
import { stepHideSeek } from '../ai/hideSeek';
import { wireProgress } from '../progression/wire';
import { refreshMissions } from '../missions/missions';
import { stepStory, wireStories } from '../missions/stories';
import { accident, setAction } from '../interactions/catActions';
import { stepEvents } from './randomEvents';
import { stepGuide } from './guide';
import { stepCare } from './care';
import { heavyFell, stepSkills } from './skills';
import { stepPlayer } from './player';
import { clamp, dist2, rand, World, type Cat, type PropState } from './world';
import { CAT_IDS, HUMAN_IDS, NEED_IDS, type CatId, type V3 } from './types';

export function createWorld(): World {
  const w = new World(); wireSenses(w); wireProgress(w); wireStories(w); return w;
}

/** One tick of the whole household. Rendering and physics read the result. */
export function step(w: World, dt: number): void {
  w.clock += dt; w.minutes += dt * TIME.minutesPerSecond;
  if (w.controlled) refreshMissions(w.progress, w.day);
  for (const id of CAT_IDS) {
    const c = w.cats[id]; needs(w, c, dt);
    if (w.isPlayer(id)) { stepPlayer(w, c, dt); stepCat(w, c, dt); if (c.needs.toilet <= 0 && c.action?.state !== 'Toilet' && c.grounded && !c.arcs.length) emergency(w, c); }
    else { thinkCat(w, c); fallIfNeeded(w, c, dt); stepCat(w, c, dt); }
    if (c.oneShot && c.oneShot.until < w.clock) c.oneShot = null;
    if (c.emote && c.emote.until < w.clock) c.emote = null;
    const r = roomAt(c.pos.x, c.pos.z); if (r !== c.room || (w.isPlayer(id) && !(w.progress.sets.rooms ?? []).includes(r))) { c.room = r; w.bus.emit('roomEntered', { cat: id, room: r, player: w.isPlayer(id) }); }
  }
  for (const id of HUMAN_IDS) {
    const h = w.humans[id]; thinkHuman(w, h); stepHuman(w, h, dt); h.room = roomAt(h.pos.x, h.pos.z);
    if (h.say && h.say.until < w.clock) h.say = null;
  }
  if (w.tvOn && w.cooled(w.humans.fahim, 'tvCheck')) { w.setCool(w.humans.fahim, 'tvCheck', 12); if (!HUMAN_IDS.some((h) => w.humans[h].state === 'WatchTV') && Math.random() < 0.3) w.tvOn = false; }
  stepDoors(w.doors, Object.values(w.humans), Object.values(w.cats), dt);
  separateCats(w); for (const id of CAT_IDS) stepBack(w, w.cats[id], dt);
  for (const id of CAT_IDS) { const c = w.cats[id], t = c.arcs.length ? 0 : tailBlocked(w.col, c.pos, poseOf(c)); c.tuck += (t - c.tuck) * Math.min(1, dt * 9); }
  props(w); messes(w, dt); chaos(w, dt); flutter(w, dt); laser(w);
  w.tutorial?.tick(dt); stepCare(w, dt); stepSkills(w); stepGuide(w); stepHideSeek(w, dt); stepEvents(w); stepStory(w, dt);
  if (w.controlled) for (const k of COLLECTIBLES) if (Math.abs(k.x - w.cat.pos.x) < 0.45 && Math.abs(k.z - w.cat.pos.z) < 0.45 && Math.abs(k.y - w.cat.pos.y) < 0.4 && !(w.progress.sets.collectibles ?? []).includes(k.id)) w.bus.emit('collectible', { id: k.id, cat: w.player });
}
function needs(w: World, c: Cat, dt: number): void {
  const t = CATS[c.id].traits, h = (dt * TIME.minutesPerSecond) / 60, asleep = c.state === 'Sleep';
  for (const n of NEED_IDS) {
    if (n === 'energy' && asleep) continue;
    let k = NEEDS[n].perHour * (asleep ? 0.4 : 1);
    if (n === 'hunger') k *= 0.7 + 0.3 * t.foodie; if (n === 'energy') k *= 0.75 + 0.25 * t.lazy; if (n === 'happiness') k *= (w.averageNeed(c) < 40 ? 1.4 : 1) * (c.needs.affection <= NEEDS.affection.urgent ? 1.5 : 1);
    w.need(c, n, -k * h);
  }
}
/** The bar reached zero. Embarrassing, but not a punishment. */
function emergency(w: World, c: Cat): void { w.bus.emit('notice', { text: 'Too late. That was urgent.', icon: 'litter' }); setAction(w, c, accident(w, c)); }
/** A cat handed back to the AI in mid-air lands first. */
function fallIfNeeded(w: World, c: Cat, dt: number): void {
  if (c.arcs.length || c.grounded) return;
  const g = w.col.ground(c.pos.x, c.pos.z, 0.06, c.pos.y + 0.1); c.vy -= 15 * dt; c.pos.y += c.vy * dt; if (c.pos.y <= g) { c.pos.y = g; c.vy = 0; c.grounded = true; }
}
/** Keeps whole bodies apart, nose to rump. A cat settled on a spot stays put and the other
 *  one makes room; two cats on the move share the push. */
function separateCats(w: World): void {
  const settled = (c: Cat): boolean => c.arcs.length > 0 || !c.grounded || (!!c.action && c.phase !== 'go' && (!!c.action.to || c.state === 'Sleep'));
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
    const a = w.cats[CAT_IDS[i]], b = w.cats[CAT_IDS[j]]; if (dist2(a.pos, b.pos) > 1) continue;
    const s = bodiesApart(a.pos, poseOf(a), b.pos, poseOf(b)); if (!s) continue;
    const fa = !settled(a), fb = !settled(b), k = fa && fb ? 0.5 : 1;
    if (fa) nudge(w, a, s.x * k, s.z * k); if (fb) nudge(w, b, -s.x * k, -s.z * k);
  }
}
/** Nobody stands about with their nose in the sofa once they are done with it. */
function stepBack(w: World, c: Cat, dt: number): void {
  if (c.arcs.length || !c.grounded || c.pos.y > 0.1 || (c.action && (c.phase === 'go' || c.action.to))) return;
  const q = { ...c.pos }; resolveBody(w.col, q, poseOf(c), MOVE.crouchHeight, MOVE.step); const d = Math.hypot(q.x - c.pos.x, q.z - c.pos.z); if (d < 0.002) return;
  const k = Math.min(1, (1.1 * dt) / d); c.pos.x += (q.x - c.pos.x) * k; c.pos.z += (q.z - c.pos.z) * k; c.dist += d * k;
}
function nudge(w: World, c: Cat, x: number, z: number): void {
  const l = Math.hypot(x, z), m = Math.min(l, 0.05) / (l || 1); c.pos.x += x * m; c.pos.z += z * m;
  w.col.resolve(c.pos, MOVE.radius, MOVE.crouchHeight, MOVE.step);
}
export function switchCat(w: World, to: CatId): void {
  if (to === w.player) return; const old = w.cat;
  if (old.action?.hold) old.action.dur = old.actT + rand(4, 14);
  old.decideAt = w.clock + 1.5; old.crouch = false; w.player = to;
  const c = w.cat; if (c.action && c.phase === 'go') setAction(w, c, null); c.cool.stuckN = 0; c.speed = 0; w.input.crouch = false; w.emote(c, 'star', 1.5);
}

// ---- Loose objects --------------------------------------------------------
/** Physics reports where an object is now. */
export function propMoved(w: World, p: PropState, pos: V3, speed: number): void {
  p.pos.x = pos.x; p.pos.y = pos.y; p.pos.z = pos.z; p.speed = speed;
  if (pos.y < -3) { p.status = 'gone'; p.respawnAt = w.clock + 5; return; }
  if (p.status === 'home' && Math.hypot(pos.x - p.home.x, pos.z - p.home.z, pos.y - p.home.y) > 0.16) p.status = 'displaced';
  if (p.status === 'displaced' && PROPS[p.type].heavy && w.clock - p.touched < 8) heavyFell(w, p);
  if (!p.counted && p.home.y > 0.3 && pos.y < p.home.y - PHYSICS.knockDrop && w.clock - p.touched < 6) {
    p.counted = true; w.bus.emit('knocked', { cat: p.lastCat, player: p.lastPlayer, prop: p.id, type: p.type, pos: { ...p.pos } });
  }
}
/** Physics reports a hard landing. */
export function propImpact(w: World, p: PropState, speed: number): void {
  if (p.status === 'broken' || p.status === 'carried') return;
  const d = PROPS[p.type], mine = w.clock - p.touched < 8;
  w.bus.emit('impact', { material: d.sound, strength: clamp(speed / 5, 0.05, 1), pos: { ...p.pos } });
  if (speed > 1.6 && mine) w.noise(p.pos, clamp(speed * (d.sound === 'soft' || d.sound === 'paper' ? 0.5 : 1.6), 1, 8), p.lastCat, d.name);
  if (d.breakAt !== null && speed > d.breakAt && ++p.hits >= d.durability) {
    p.status = 'broken'; p.respawnAt = w.clock + PHYSICS.respawnSeconds;
    w.bus.emit('broke', { cat: p.lastCat, player: mine && p.lastPlayer, prop: p.id, type: p.type, pos: { ...p.pos } }); w.bus.emit('sound', { name: 'shatter', pos: p.pos });
    w.addMess('shards', p.pos.x, p.pos.z, mine ? p.lastCat : null, mine && p.lastPlayer, floorY(w, p));
    if (d.spills === 'spill') w.addMess('spill', p.pos.x + 0.12, p.pos.z + 0.06, mine ? p.lastCat : null, false, floorY(w, p));
  } else if (d.spills && !p.counted2 && speed > 1.2 && p.home.y - p.pos.y > (p.home.y > 0.35 ? 0.25 : 0.04) && mine) {
    p.counted2 = true; w.addMess(d.spills, p.pos.x, p.pos.z, p.lastCat, p.lastPlayer, floorY(w, p));
  }
}
const floorY = (w: World, p: PropState): number => w.col.ground(p.pos.x, p.pos.z, 0.02, p.pos.y + 0.05);
function props(w: World): void {
  for (const p of w.props.values()) {
    if ((p.status === 'broken' || p.status === 'gone') && w.clock > p.respawnAt) {
      // A replacement appears only after the mess is gone and nobody is watching the shelf.
      const mess = w.messes.some((m) => m.type === 'shards' && dist2(m, p.pos) < 1); const c = w.cat; const seen = w.controlled && dist2(c.pos, p.home) < 3.5;
      if (!mess && !seen) { p.status = 'home'; p.pos = { ...p.home }; p.hits = 0; p.counted = false; p.counted2 = false; p.reset = true; } else p.respawnAt = w.clock + 6;
    }
    if (p.status === 'home' && p.counted) { p.counted = false; p.counted2 = false; }
  }
}
function messes(w: World, dt: number): void {
  for (const m of w.messes) m.age += dt;
  // Walking through something wet leaves paw prints.
  for (const id of CAT_IDS) { const c = w.cats[id]; if (c.speed < 0.5 || c.pos.y > 0.1 || !w.cooled(c, 'paws')) continue; const m = w.messes.find((q) => (q.type === 'puddle' || q.type === 'spill') && dist2(q, c.pos) < 0.22); if (m) { w.setCool(c, 'paws', 60); w.need(c, 'hygiene', -6); c.cool.wetAt = w.clock; } if (c.cool.wetAt && w.clock - c.cool.wetAt > 0.7) { c.cool.wetAt = 0; w.addMess('paws', c.pos.x, c.pos.z, id, w.isPlayer(id)); } }
}
function chaos(w: World, dt: number): void {
  const away = [...w.props.values()].filter((p) => p.status === 'displaced' && !PROPS[p.type].toy).length;
  const floor = Math.min(60, w.messes.length * CHAOS.perMessFloor + away * CHAOS.perDisplacedFloor + Object.values(w.damage).reduce((s, d) => s + d / 25, 0));
  if (w.chaos > floor) w.chaos = Math.max(floor, w.chaos - CHAOS.calm * dt); else w.chaos = Math.min(floor, w.chaos + CHAOS.calm * dt * 2);
}
function flutter(w: World, dt: number): void {
  w.butterflies.forEach((b, i) => {
    const t = w.clock * 0.35 + i * 2.1, near = Object.values(w.cats).some((c) => dist2(c.pos, b) < 0.8);
    const tx = -0.5 + Math.sin(t * 0.9 + i) * 6, tz = 10.4 + Math.cos(t * 1.1 + i * 2) * 3.4, ty = near ? 1.4 : 0.55 + Math.sin(t * 5) * 0.2;
    b.x += (tx - b.x) * dt * 0.5; b.z += (tz - b.z) * dt * 0.5; b.y += (ty - b.y) * dt * 2.5;
  });
}
function laser(w: World): void {
  const l = w.laser; if (!l) return; if (w.clock > l.until) { w.laser = null; return; }
  const t = w.clock; const want = w.nav.cat.nearest(l.pos.x + Math.sin(t * 1.9) * 0.05 + Math.sin(t * 4.3) * 0.04, l.pos.z + Math.cos(t * 2.3) * 0.05 + Math.cos(t * 3.7) * 0.03); if (want) l.pos = want;
  for (const id of CAT_IDS) {
    const c = w.cats[id]; if (dist2(c.pos, l.pos) > 0.3 || !w.cooled(c, 'laser')) continue;
    w.setCool(c, 'laser', 1.2); w.need(c, 'happiness', 5); const a = Math.random() * 6.28, n = w.nav.cat.nearest(l.pos.x + Math.sin(a) * 1.4, l.pos.z + Math.cos(a) * 1.4); if (n) l.pos = n;
    w.bus.emit('played', { cat: id, player: w.isPlayer(id), toy: 'laser' });
  }
}
export function callLaser(w: World): void {
  const c = w.cat, at = w.nav.cat.nearest(c.pos.x + Math.sin(c.yaw) * 1.2, c.pos.z + Math.cos(c.yaw) * 1.2); if (!at) return; w.laser = { pos: at, until: w.clock + 16 };
  for (const id of CAT_IDS) { const o = w.cats[id]; if (w.isPlayer(id) || dist2(o.pos, at) > 5 || o.state === 'Sleep' || ['Eat', 'Drink', 'Toilet'].includes(o.state)) continue; const l = w.laser; setAction(w, o, { kind: 'laser', state: 'Play', anim: 'pounce', at: null, to: null, run: true, reach: 0.25, track: () => l.pos, dur: 0.5, end: () => { o.decideAt = 0; } }); w.emote(o, 'bang'); }
}
