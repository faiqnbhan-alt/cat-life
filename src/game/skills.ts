import { GAPS, HEAVY, HIGH, SHELF_Y, type Gap } from '../config/skills';
import { PROPS } from '../config/props';
import { CATS } from '../config/cats';
import { angleTo, dist2, type Cat, type CatAction, type PropState, type World } from './world';

/** Bella: through the wall, low and flat. */
export function squeeze(w: World, c: Cat, g: Gap): CatAction {
  const s = dist2(c.pos, g.sides[0]) <= dist2(c.pos, g.sides[1]) ? 0 : 1, a = g.sides[s], dir = Math.sign(g.sides[1 - s].x - a.x); let b = g.sides[1 - s];
  // Walk a little way out, so the camera has room behind.
  for (let k = 0.45; k <= 1; k += 0.05) { const q = { x: g.at.x + dir * k, z: g.at.z }; if (!w.nav.cat.ok(q.x, q.z)) break; b = q; }
  return {
    kind: 'squeeze', state: 'Walk', anim: 'hide', at: a, to: { x: a.x, y: 0, z: a.z }, yaw: angleTo(a, b), dur: 0.35,
    end: (done) => { if (!done) return; c.arcs.push({ from: { x: c.pos.x, y: 0, z: c.pos.z }, to: { x: b.x, y: 0, z: b.z }, t: 0, dur: 0.45 + dist2(a, b) * 0.85, h: 0, crawl: true }); w.bus.emit('sound', { name: 'rustle', pos: c.pos }); w.bus.emit('skill', { cat: c.id, player: w.isPlayer(c.id), id: g.id }); },
  };
}
/** Which way a heavy thing goes over: onto open floor, as near as possible to where it is pushed. */
export function fallWay(w: World, c: Cat, p: PropState): { x: number; z: number } {
  const push = angleTo(c.pos, p.pos); let best = push, bs = -9;
  for (let i = 0; i < 16; i++) { const a = i * 0.3927, x = Math.sin(a), z = Math.cos(a); if (![0.38, 0.5, 0.62].every((r) => w.nav.cat.ok(p.pos.x + x * r, p.pos.z + z * r))) continue; const on = Math.hypot(p.pos.x + x * 0.5 - c.pos.x, p.pos.z + z * 0.5 - c.pos.z) < 0.4 ? 1.5 : 0, s = Math.cos(a - push) - on; if (s > bs) { bs = s; best = a; } }
  return { x: Math.sin(best), z: Math.cos(best) };
}
/** Tom: leans on it until it goes. The physics layer lets it fall. */
export function topple(w: World, c: Cat, p: PropState): CatAction {
  let went = false; const f = fallWay(w, c, p);
  return {
    kind: 'topple', state: 'Interact', anim: 'scratch', at: null, to: null, track: () => p.pos, reach: 0.52, dur: 2.3, look: () => ({ x: p.pos.x, y: 0.3, z: p.pos.z }),
    tick: (_dt, t) => {
      if (went || t < 1.5 || p.status !== 'home') return; went = true;
      p.lastCat = c.id; p.lastPlayer = w.isPlayer(c.id); p.touched = w.clock; p.impulses.push({ x: f.x, y: 0, z: f.z }); w.bus.emit('sound', { name: 'clunk', pos: p.pos }); w.bus.emit('skill', { cat: c.id, player: w.isPlayer(c.id), id: p.id });
    },
    end: (done) => { if (done) w.need(c, 'happiness', 9); },
  };
}
/** Tried by the wrong cat: a sniff, and a hint about who to ask. */
export const cannot = (w: World, c: Cat, who: 'bella' | 'tom', at: { x: number; z: number }): CatAction => ({ kind: 'cannot', state: 'Interact', anim: 'interact', at: null, to: null, yaw: angleTo(c.pos, at), dur: 1.1, end: () => { w.emote(c, 'grump'); w.bus.emit('notice', { text: who === 'bella' ? 'Only Bella fits through there' : 'Only Tom is heavy enough for that', icon: 'paw' }); } });

/** Falls over once pushed: the mess is certain, whatever the physics does with the rest. */
export function heavyFell(w: World, p: PropState): void {
  if (p.counted2) return; p.counted2 = true; const d = PROPS[p.type], l = Math.hypot(p.pos.x - p.home.x, p.pos.z - p.home.z) || 1, a = w.nav.cat.nearest(p.home.x + ((p.pos.x - p.home.x) / l) * 0.55, p.home.z + ((p.pos.z - p.home.z) / l) * 0.55) ?? p.pos;
  if (d.spills) w.addMess(d.spills, a.x, a.z, p.lastCat, p.lastPlayer); w.noise(p.pos, 7, p.lastCat, d.name); w.bus.emit('impact', { material: d.sound, strength: 0.9, pos: { ...p.pos } });
}
export function stepSkills(w: World): void {
  // A heavy thing is in the way while it stands, and not once it has been pushed over.
  for (const h of HEAVY) { const b = w.heavy[h.id], up = w.props.get(h.id)?.status === 'home', i = w.col.boxes.indexOf(b); if (up && i < 0) { w.col.boxes.push(b); w.col.changed(); } else if (!up && i >= 0) { w.col.boxes.splice(i, 1); w.col.changed(); } }
  for (const c of Object.values(w.cats)) if (c.grounded && !c.arcs.length && c.pos.y > SHELF_Y - 0.05 && c.pos.y < SHELF_Y + 0.12) for (const s of HIGH) if (Math.abs(c.pos.x - s.x) < 0.34 && Math.abs(c.pos.z - s.z) < 0.34 && w.cooled(c, s.id)) { w.setCool(c, s.id, 30); w.bus.emit('skill', { cat: c.id, player: w.isPlayer(c.id), id: s.id }); }
}
/** Things the cats do with their skills when nobody is steering them. */
export const nearGap = (c: Cat, max: number): Gap | undefined => GAPS.filter((g) => dist2(g.at, c.pos) < max).sort((a, b) => dist2(a.at, c.pos) - dist2(b.at, c.pos))[0];
export const standing = (w: World): PropState[] => HEAVY.map((h) => w.props.get(h.id)).filter((p): p is PropState => p?.status === 'home');
export const jumpFactor = (c: Cat): number => CATS[c.id].jump;
