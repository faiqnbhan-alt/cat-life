import { MOVE } from '../config/balance';
import { CATS } from '../config/cats';
import { moveCat } from '../physics/collision';
import { legsApart, poseOf } from '../physics/body';
import { setAction } from '../interactions/catActions';
import { hasPerk } from '../inventory/items';
import { speedFactor } from './care';
import { jumpFactor } from './skills';
import { clamp, dist2, turnTo, type Cat, type World } from './world';

/** Direct control of the player's cat. */
export function stepPlayer(w: World, c: Cat, dt: number): void {
  const inp = w.input, mag = Math.min(1, Math.hypot(inp.x, inp.z)), moving = mag > 0.12;
  if (c.arcs.length) { inp.jump = false; return; }
  if (c.action) {
    if ((moving && (c.phase !== 'settle' || c.actT > 0.25) && c.actT > 0.18) || inp.jump) setAction(w, c, null);
    else return;
    c.state = 'Idle';
  }
  c.crouch = inp.crouch || w.col.ceiling(c.pos.x, c.pos.z, MOVE.radius * 0.8, c.pos.y + 0.1) < c.pos.y + MOVE.height;
  const run = inp.run && !c.crouch && c.needs.energy > 3;
  const top = (c.crouch ? MOVE.crouch : run ? MOVE.run : MOVE.walk) * CATS[c.id].speed * mag * speedFactor(c) * (hasPerk(w.progress, 'zoom') && run ? 1.12 : 1);
  if (moving) c.speed += clamp(top - c.speed, -MOVE.accel * dt, MOVE.accel * (c.grounded ? 1 : 0.4) * dt); else c.speed = Math.max(0, c.speed - MOVE.accel * (c.grounded ? 1.3 : 0.25) * dt);
  if (moving) c.yaw = turnTo(c.yaw, Math.atan2(inp.x, inp.z), dt * MOVE.turn);
  if (inp.jump && c.grounded) { c.vy = (hasPerk(w.progress, 'spring') ? MOVE.superJump : MOVE.jump) * jumpFactor(c); c.grounded = false; c.oneShot = null; w.need(c, 'energy', -0.15); w.bus.emit('jump', { cat: c.id, pos: c.pos }); }
  inp.jump = false;
  const bx = c.pos.x, bz = c.pos.z, wasUp = !c.grounded;
  const r = moveCat(w.col, c, Math.sin(c.yaw) * c.speed * dt, Math.cos(c.yaw) * c.speed * dt, dt, moving, poseOf(c));
  if (wasUp && c.grounded && r.landed > 1.2) { c.oneShot = { anim: 'land', until: w.clock + 0.2 }; w.bus.emit('land', { cat: c.id, pos: c.pos, drop: r.landed }); if (r.landed > 5) w.noise(c.pos, 2.5, c.id, 'thud'); }
  for (const h of Object.values(w.humans)) if (!h.seat && c.pos.y < 1 && dist2(h.pos, c.pos) < 0.7) { const s = legsApart(c.pos, poseOf(c), h.pos, 0.13); if (s) { c.pos.x += s.x; c.pos.z += s.z; w.col.resolve(c.pos, MOVE.radius, MOVE.crouchHeight, MOVE.step); } }
  const made = Math.hypot(c.pos.x - bx, c.pos.z - bz); c.dist += made; if (made < c.speed * dt * 0.3 && c.grounded) c.speed = Math.min(c.speed, 0.5);
  if (run && moving) w.need(c, 'energy', -0.25 * dt);
  if (!c.grounded) { c.state = 'Jump'; c.anim = 'jump'; }
  else if (c.speed > 0.08) {
    c.state = c.speed > 2.1 ? 'Run' : 'Walk'; c.anim = c.speed > 2.1 ? 'run' : 'walk'; c.decideAt = w.clock;
    c.stepAcc += made; if (c.stepAcc > (run ? 0.42 : 0.24)) { c.stepAcc = 0; w.bus.emit('step', { who: c.id, pos: c.pos, human: false, run }); }
  } else { c.state = 'Idle'; const idle = w.clock - c.decideAt; c.anim = c.crouch ? 'hide' : idle > 22 ? 'loaf' : idle > 7 ? 'sit' : 'idle'; }
}
