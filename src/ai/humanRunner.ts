import { MOVE } from '../config/balance';
import { angleTo, clamp, dist2, turnTo, type Human, type HumanTask, type World } from '../game/world';

/** Gives a person something to do. Lower-priority work never interrupts higher. */
export function assign(w: World, h: Human, t: HumanTask, force = false): boolean {
  if (h.task && !force && h.task.pri >= t.pri) return false;
  const old = h.task; h.task = null;
  if (old && h.phase === 'do') old.end?.(false);
  h.task = t; h.phase = 'go'; h.taskT = 0; h.path = null; h.pathI = 0; h.stuck = 0; h.repath = 0;
  if (t.carry !== undefined) h.carry = t.carry;
  else if (h.carry && h.carry !== 'mop' && h.carry !== 'prop') h.carry = null;
  void w; return true;
}
export function finish(w: World, h: Human, done: boolean): void {
  const t = h.task; if (!t) return;
  h.task = null; if (h.phase === 'do' || done) t.end?.(done);
  h.look = null; h.cleaning = null;
  if (h.task) return;
  const n = done ? t.next?.() : null;
  if (n) assign(w, h, n, true); else { h.state = 'Idle'; h.cool.plan = w.clock + 0.6 + Math.random() * 1.5; if (h.carry && h.carry !== 'mop') h.carry = null; }
}
export function stepHuman(w: World, h: Human, dt: number): void {
  h.animT += dt;
  const t = h.task;
  // Get up before going anywhere else.
  if (h.seat && (!t || t.seat !== h.seat)) {
    const s = h.seat, at = h.stand ?? s.humanApproach ?? { x: h.pos.x, z: h.pos.z };
    h.seatK = Math.max(0, h.seatK - dt / 0.8); place(h, s.pos, at, h.seatK); h.speed = 0; h.anim = 'stand'; h.state = 'Idle';
    if (h.seatK <= 0) { h.seat = null; h.pos.y = 0; h.pos.x = at.x; h.pos.z = at.z; }
    return;
  }
  if (!t) { h.speed = 0; h.state = 'Idle'; h.anim = 'stand'; return; }
  h.taskT += dt;
  if (h.phase === 'go') {
    const goal = t.seat ? t.seat.humanApproach : t.track ? t.track() : t.at;
    if (!goal || h.seat) { h.phase = 'settle'; h.taskT = 0; }
    else {
      const d = dist2(h.pos, goal);
      if (d < (t.track ? t.reach ?? 0.6 : t.reach ?? 0.12)) { h.phase = 'settle'; h.taskT = 0; h.path = null; }
      else { if (h.taskT > 40) { finish(w, h, false); return; } walk(w, h, goal, t, dt); return; }
    }
  }
  if (h.phase === 'settle') {
    h.speed = 0;
    if (t.seat) {
      if (!h.seat) { h.seat = t.seat; h.stand = { x: h.pos.x, z: h.pos.z }; h.seatK = 0; }
      h.seatK = Math.min(1, h.seatK + dt / 0.9); h.yaw = turnTo(h.yaw, t.seat.yaw, dt * 7); place(h, t.seat.pos, h.stand as { x: number; z: number }, h.seatK);
      h.anim = h.seatK > 0.35 ? (t.seat.kind === 'humanBed' ? 'sleep' : 'sit') : 'stand'; h.state = 'Sit';
      if (h.seatK < 1) return;
    } else if (t.yaw !== undefined && h.taskT < 0.35) { h.yaw = turnTo(h.yaw, t.yaw, dt * 9); h.anim = 'stand'; return; }
    h.phase = 'do'; h.taskT = 0; t.start?.();
    if (h.task !== t) return;
  }
  h.speed = 0; h.state = t.state; h.anim = t.anim; if (t.carry !== undefined) h.carry = t.carry;
  const yaw = t.seat ? t.seat.yaw : t.yaw; if (yaw !== undefined) h.yaw = turnTo(h.yaw, yaw, dt * 6);
  h.look = t.look?.() ?? null; if (h.look && !t.seat) h.yaw = turnTo(h.yaw, angleTo(h.pos, h.look), dt * 5);
  const early = t.tick?.(dt, h.taskT);
  if (h.task !== t) return;
  if (early || h.taskT >= t.dur) finish(w, h, true);
}
function place(h: Human, s: { x: number; y: number; z: number }, at: { x: number; z: number }, k: number): void {
  const e = k * k * (3 - 2 * k); h.pos.x = at.x + (s.x - at.x) * e; h.pos.z = at.z + (s.z - at.z) * e; h.pos.y = s.y * e;
}
function walk(w: World, h: Human, goal: { x: number; z: number }, t: HumanTask, dt: number): void {
  const moving = !!t.track;
  if (!h.path || (moving && w.clock > h.repath)) {
    h.path = w.nav.human.path(h.pos, goal); h.pathI = 0; h.repath = w.clock + (moving ? 0.6 : 99);
    if (!h.path) { finish(w, h, false); return; }
  }
  const pt = h.path[h.pathI];
  if (!pt) { if (moving) { h.path = null; h.repath = 0; if ((h.stuck += dt) > 0.6) { h.stuck = 0; h.phase = 'settle'; h.taskT = 0; } } else { h.phase = 'settle'; h.taskT = 0; } return; }
  const d = dist2(h.pos, pt);
  if (d < 0.12) { h.pathI++; if (h.pathI >= h.path.length) { h.phase = moving && dist2(h.pos, goal) > (t.reach ?? 0.6) + 0.5 ? 'go' : 'settle'; h.taskT = 0; h.path = null; } return; }
  const top = t.run ? MOVE.humanHurry : MOVE.humanWalk; h.speed += clamp(top - h.speed, -6 * dt, 4 * dt);
  h.yaw = turnTo(h.yaw, angleTo(h.pos, pt), dt * 7);
  let dx = (pt.x - h.pos.x) / d, dz = (pt.z - h.pos.z) / d, slow = 1;
  for (const o of Object.values(w.humans)) { if (o === h || o.seat) continue; const od = dist2(o.pos, h.pos); if (od < 0.6 && od > 0.01) { const k = (0.6 - od) / 0.6 * 1.6; dx += ((h.pos.x - o.pos.x) / od - (h.pos.z - o.pos.z) / od * 0.8) * k; dz += ((h.pos.z - o.pos.z) / od + (h.pos.x - o.pos.x) / od * 0.8) * k; } }
  // Slow down rather than step on a cat.
  for (const c of Object.values(w.cats)) { const cd = dist2(c.pos, h.pos); if (cd < 0.55 && c.pos.y < 0.3) { const ahead = (c.pos.x - h.pos.x) * dx + (c.pos.z - h.pos.z) * dz; if (ahead > 0) { slow = 0.45; dx += (-(c.pos.z - h.pos.z) / cd) * 0.7; dz += ((c.pos.x - h.pos.x) / cd) * 0.7; } } }
  const l = Math.hypot(dx, dz) || 1, st = Math.min(h.speed * slow * dt, d + 0.02), bx = h.pos.x, bz = h.pos.z;
  h.pos.x += (dx / l) * st; h.pos.z += (dz / l) * st; w.col.resolve(h.pos, 0.17, 1.5, 0.13);
  const made = Math.hypot(h.pos.x - bx, h.pos.z - bz); h.dist += made;
  h.stuck = made < st * 0.25 ? h.stuck + dt : Math.max(0, h.stuck - dt * 2);
  if (h.stuck > 1) { h.stuck = 0; h.path = null; h.cool.stuckN = (h.cool.stuckN ?? 0) + 1; if (h.cool.stuckN > 4) { h.cool.stuckN = 0; finish(w, h, false); return; } }
  h.state = 'Walk'; h.anim = t.goAnim ?? 'walk';
  h.stepAcc += made; if (h.stepAcc > 0.55) { h.stepAcc = 0; w.bus.emit('step', { who: h.id, pos: h.pos, human: true, run: !!t.run }); }
}
