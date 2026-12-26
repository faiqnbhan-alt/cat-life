import { MOVE } from '../config/balance';
import { CATS } from '../config/cats';
import { angleTo, clamp, dist2, turnTo, type Cat, type World } from '../game/world';
import type { V3 } from '../game/types';
import { fitYaw } from '../physics/body';

/** Carries out a cat's current action: walk there, hop into place, then do it. */
const arcTo = (c: Cat, to: V3): void => {
  const from = c.arcs.length ? c.arcs[c.arcs.length - 1].to : { ...c.pos }, d = Math.hypot(to.x - from.x, to.z - from.z), up = to.y - from.y;
  c.arcs.push({ from: { ...from }, to: { ...to }, t: 0, dur: 0.34 + d * 0.14 + Math.abs(up) * 0.1, h: Math.max(0.1, up > 0 ? 0.16 + up * 0.12 : 0.12) });
};
/** Hop chain up a piece of furniture, using its lower perches as steps. */
function climb(w: World, c: Cat, to: V3, furniture?: string): void {
  if (to.y - c.pos.y > 1 && furniture) {
    const steps = w.spots.filter((s) => s.furniture === furniture && s.kind !== 'hide' && s.pos.y > c.pos.y + 0.2 && s.pos.y < to.y - 0.25).sort((a, b) => a.pos.y - b.pos.y);
    for (const s of steps) arcTo(c, s.pos);
  }
  arcTo(c, to);
}
function stepArc(w: World, c: Cat, dt: number): boolean {
  const a = c.arcs[0]; if (!a) return false;
  if (a.t === 0 && !a.crawl) { w.bus.emit('jump', { cat: c.id, pos: c.pos }); }
  a.t = Math.min(1, a.t + dt / a.dur);
  c.yaw = turnTo(c.yaw, angleTo(a.from, a.to), dt * 14);
  c.pos.x = a.from.x + (a.to.x - a.from.x) * a.t; c.pos.z = a.from.z + (a.to.z - a.from.z) * a.t;
  c.pos.y = a.from.y + (a.to.y - a.from.y) * a.t + a.h * 4 * a.t * (1 - a.t);
  if (a.crawl) { const v = dist2(a.from, a.to) / a.dur; c.state = 'Walk'; c.anim = 'walk'; c.crouch = true; c.speed = v; c.dist += v * dt; if (a.t >= 1) { c.arcs.shift(); c.crouch = false; c.speed = 0; } return true; }
  c.state = 'Jump'; c.anim = 'jump'; c.speed = 0; c.grounded = false;
  if (a.t >= 1) { c.pos.y = a.to.y; c.grounded = true; c.vy = 0; c.arcs.shift(); w.bus.emit('land', { cat: c.id, pos: c.pos, drop: Math.max(0, a.from.y - a.to.y) }); }
  return true;
}
export function abort(w: World, c: Cat): void {
  const a = c.action; c.action = null; c.path = null;
  if (a && c.phase === 'do') a.end?.(false);
  c.hidden = null; c.decideAt = w.clock + 0.6;
}

export function stepCat(w: World, c: Cat, dt: number): void {
  c.animT += dt;
  if (stepArc(w, c, dt)) return;
  const a = c.action;
  const player = w.isPlayer(c.id);
  if (!a) { if (!player) { c.speed = 0; } return; }
  c.actT += dt;
  if (c.phase === 'go') {
    const goal = a.track ? a.track() : a.at;
    if (!goal) { c.phase = 'settle'; c.actT = 0; }
    else {
      const d = dist2(c.pos, goal), reach = a.track ? a.reach ?? 0.4 : 0.09;
      const samePlace = a.to && a.to.y > 0.12 && Math.abs(c.pos.y - a.to.y) < 0.1 && dist2(c.pos, a.to) < 1.2;
      if (samePlace || (d < reach && (c.pos.y < 0.15 || !a.track || Math.abs(c.pos.y) < 0.5))) { c.phase = 'settle'; c.actT = 0; c.path = null; }
      else {
        if (c.actT > 26) { abort(w, c); return; }
        walk(w, c, goal, a.run ?? false, !!a.track, dt);
        return;
      }
    }
  }
  if (c.phase === 'settle') {
    if (a.to && (dist2(c.pos, a.to) > 0.05 || Math.abs(a.to.y - c.pos.y) > 0.05)) {
      const flat = Math.abs(a.to.y - c.pos.y) < 0.13;
      if (flat && dist2(c.pos, a.to) < 0.9) {
        const d = Math.max(1e-4, dist2(c.pos, a.to)), st = Math.min(d, MOVE.walk * dt); c.yaw = turnTo(c.yaw, d > 0.15 ? angleTo(c.pos, a.to) : a.yaw ?? c.yaw, dt * 9);
        c.pos.x += ((a.to.x - c.pos.x) / d) * st; c.pos.z += ((a.to.z - c.pos.z) / d) * st; c.pos.y += (a.to.y - c.pos.y) * Math.min(1, dt * 10); c.speed = MOVE.walk * 0.6; c.dist += st; c.state = 'Walk'; c.anim = 'walk';
        return;
      }
      climb(w, c, a.to, a.spot?.furniture); return;
    }
    if (a.to) { c.pos.x = a.to.x; c.pos.z = a.to.z; c.pos.y = a.to.y; }
    c.phase = 'do'; c.actT = 0; c.speed = 0; c.grounded = true; c.vy = 0; a.start?.();
    if (c.action !== a) return;
  }
  // do
  c.speed = 0; c.state = a.state; c.anim = a.anim;
  if (a.yaw !== undefined) c.yaw = turnTo(c.yaw, a.yaw, dt * 7);
  else if (!a.to && !a.track && c.pos.y < 0.1) c.yaw = turnTo(c.yaw, fitYaw(w.col, c.pos, c.yaw, CATS[c.id].scale), dt * 4);
  c.look = a.look?.() ?? null;
  if (a.look && a.track && c.look) c.yaw = turnTo(c.yaw, angleTo(c.pos, c.look), dt * 6);
  const early = a.tick?.(dt, c.actT);
  if (c.action !== a || (c.phase as string) !== 'do') return;
  if (early || (c.actT >= a.dur && !(a.hold && player))) { c.action = null; c.look = null; a.end?.(true); w.setCool(c, a.kind, 6); c.decideAt = w.clock + 0.5 + Math.random() * 1.6; c.state = 'Idle'; }
}

function walk(w: World, c: Cat, goal: { x: number; z: number }, run: boolean, moving: boolean, dt: number): void {
  if (c.pos.y > 0.13) {
    const p = w.nav.cat.nearest(c.pos.x + (goal.x - c.pos.x) * 0.05, c.pos.z + (goal.z - c.pos.z) * 0.05, 3);
    if (!p) { abort(w, c); return; }
    arcTo(c, { x: p.x, y: 0, z: p.z }); return;
  }
  // Squeezed somewhere off the map? Hop back to the nearest good floor.
  if (!w.nav.cat.ok(c.pos.x, c.pos.z)) { const p = w.nav.cat.nearest(c.pos.x, c.pos.z, 4); if (p && dist2(p, c.pos) > 0.32) { arcTo(c, { x: p.x, y: 0, z: p.z }); c.path = null; return; } }
  if (!c.path || (moving && w.clock > c.repath)) {
    const direct = dist2(c.pos, goal) < 1.6 && w.nav.cat.clear(c.pos, goal);
    c.path = direct ? [{ x: goal.x, z: goal.z }] : w.nav.cat.path(c.pos, goal); c.pathI = 0; c.repath = w.clock + (moving ? 0.35 : 99);
    if (!c.path) { abort(w, c); return; }
  }
  const pt = c.path[c.pathI];
  if (!pt) { if (moving) c.repath = 0; else abort(w, c); return; }
  const d = dist2(c.pos, pt);
  if (d < 0.1) { c.pathI++; if (c.pathI >= c.path.length) { if (moving) { c.path = null; } else { c.pos.x += (pt.x - c.pos.x) * 0.5; c.pos.z += (pt.z - c.pos.z) * 0.5; } } return; }
  const top = (run ? MOVE.run * 0.82 : MOVE.walk) * CATS[c.id].speed * (c.needs.energy < 12 ? 0.75 : 1);
  c.speed += clamp(top - c.speed, -MOVE.accel * dt, MOVE.accel * 0.7 * dt);
  const want = fitYaw(w.col, c.pos, angleTo(c.pos, pt), CATS[c.id].scale, MOVE.crouchHeight); c.yaw = turnTo(c.yaw, want, dt * (run ? 15 : 12));
  let dx = (pt.x - c.pos.x) / d, dz = (pt.z - c.pos.z) / d;
  // Steer around other bodies.
  for (const o of [...Object.values(w.cats), ...Object.values(w.humans)]) {
    if (o === (c as unknown)) continue; const od = dist2(o.pos, c.pos); const rr = 'needs' in o ? 0.58 : 0.46;
    if (od < rr && od > 0.01 && Math.abs(o.pos.y - c.pos.y) < 0.4 && !(c.action?.track && od < (c.action.reach ?? 0.4) + 0.1)) { const k = (rr - od) / rr * 1.3, ox = (c.pos.x - o.pos.x) / od, oz = (c.pos.z - o.pos.z) / od; dx += ox * k - oz * k * 0.7; dz += oz * k + ox * k * 0.7; }
  }
  const l = Math.hypot(dx, dz) || 1, st = Math.min(c.speed * dt, d + 0.02), bx = c.pos.x, bz = c.pos.z;
  c.pos.x += (dx / l) * st; c.pos.z += (dz / l) * st;
  w.col.resolve(c.pos, 0.1, MOVE.crouchHeight - 0.01, MOVE.step);
  c.pos.y += (w.col.ground(c.pos.x, c.pos.z, 0.05, c.pos.y + MOVE.step) - c.pos.y) * Math.min(1, dt * 14);
  const made = Math.hypot(c.pos.x - bx, c.pos.z - bz); c.dist += made;
  c.stuck = made < st * 0.25 ? c.stuck + dt : Math.max(0, c.stuck - dt * 2);
  if (c.stuck > 0.8) { c.stuck = 0; c.path = null; if ((c.cool.stuckN = (c.cool.stuckN ?? 0) + 1) > 4) { c.cool.stuckN = 0; abort(w, c); } }
  c.state = run ? 'Run' : 'Walk'; c.anim = c.speed > 2 ? 'run' : 'walk';
  c.stepAcc += made; if (c.stepAcc > (run ? 0.42 : 0.24)) { c.stepAcc = 0; w.bus.emit('step', { who: c.id, pos: c.pos, human: false, run }); }
}
