import * as THREE from 'three';
import { B, CAT_BONES, type CatRig } from '../cats/catRig';
import type { Cat } from '../game/world';
import type { CatAnim } from '../game/types';
import { K, N, catPose, cycleLength, type Pose } from './catPoses';

const at = CAT_BONES.map((b) => b.at);
const seg = (a: number, b: number): [number, number, number] => { const y = at[b][1] - at[a][1], z = at[b][2] - at[a][2]; return [Math.hypot(y, z), Math.atan2(z, -y), 0]; };
const LEG = [
  { u: B.flU, l: B.flL, p: B.flP, k: K.flX, front: true }, { u: B.frU, l: B.frL, p: B.frP, k: K.frX, front: true }, { u: B.hlU, l: B.hlL, p: B.hlP, k: K.hlX, front: false }, { u: B.hrU, l: B.hrL, p: B.hrP, k: K.hrX, front: false },
].map((q) => ({ ...q, s1: seg(q.u, q.l), s2: seg(q.l, q.p) }));
const m0 = new THREE.Matrix4(), mH = new THREE.Matrix4(), mS = new THREE.Matrix4(), mC = new THREE.Matrix4(), inv = new THREE.Matrix4(), v = new THREE.Vector3(), q0 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);

const TALL = new Set<CatAnim>(['idle', 'walk', 'run', 'meow', 'eat', 'drink', 'interact', 'play', 'stretch', 'yawn', 'land', 'sneeze', 'toilet']);

/** Turns the simulation's idea of what a cat is doing into bone rotations. */
export class CatAnimator {
  private pose: Pose = new Float32Array(N); private next: Pose = new Float32Array(N); private from: Pose = new Float32Array(N);
  private anim: CatAnim | '' = ''; private t = 0; private mixT = 1; private phase = 0; private lastDist = 0; private blink = 2; private lookY = 0; private lookP = 0;
  face = { eye: 1, mouth: 0, pupil: 0.5 };
  constructor(private rig: CatRig, private seed: number, private scale: number) { for (const b of rig.bones) b.rotation.order = 'XYZ'; for (const l of LEG) rig.bones[l.u].rotation.order = 'ZXY'; }

  update(c: Cat, dt: number, night: number): void {
    const want = c.oneShot && !['jump', 'walk', 'run'].includes(c.anim) ? c.oneShot.anim : c.anim;
    if (want !== this.anim) { this.from.set(this.pose); this.mixT = this.anim === '' ? 1 : 0; this.anim = want; this.t = 0; }
    this.t += dt; const quick = want === 'jump' || want === 'land' || want === 'run' ? 0.12 : want === 'sleep' || want === 'sleepBack' ? 0.8 : 0.26; this.mixT = Math.min(1, this.mixT + dt / quick);
    const g = want === 'run' ? 'run' : 'walk'; this.phase += Math.max(0, c.dist - this.lastDist) / (cycleLength(g) * this.scale); this.lastDist = c.dist;
    catPose(this.next, want, { t: this.t, phase: this.phase, speed: c.speed, flat: c.action?.spot?.scratchType === 'carpet', seed: this.seed });
    const k = this.mixT * this.mixT * (3 - 2 * this.mixT), p = this.pose; for (let i = 0; i < N; i++) p[i] = this.from[i] + (this.next[i] - this.from[i]) * k;
    // Watch whatever has the cat's attention.
    let ly = 0, lp = 0; if (c.look) { const dx = c.look.x - c.pos.x, dz = c.look.z - c.pos.z; let a = Math.atan2(dx, dz) - c.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); ly = Math.max(-0.9, Math.min(0.9, a)); lp = Math.max(-0.7, Math.min(0.5, -Math.atan2(c.look.y - c.pos.y - 0.3, Math.hypot(dx, dz) + 0.15))); }
    const calm = ['eat', 'drink', 'sleep', 'sleepBack', 'groom', 'groomScratch', 'scratch', 'tailChase'].includes(want) ? 0 : 1;
    this.lookY += (ly * calm - this.lookY) * Math.min(1, dt * 7); this.lookP += (lp * calm - this.lookP) * Math.min(1, dt * 7);
    // Something right behind? The tail goes straight up instead of through it.
    if (TALL.has(want) && c.tuck > 0.01) { p[K.t1] += (1.25 - p[K.t1]) * c.tuck; for (const i of [1, 2, 3, 4]) p[K.t1 + i] *= 1 - c.tuck * 0.8; p[K.tailYaw] *= 1 - c.tuck; p[K.tailWave] *= 1 - c.tuck; }
    // A sad cat carries its head and tail low, ears a little back.
    if (TALL.has(want) && c.gloom > 0.01) { const s = c.gloom; p[K.neck] += 0.34 * s; p[K.head] += 0.16 * s; p[K.ears] += 0.45 * s; p[K.eye] *= 1 - 0.25 * s; p[K.t1] += (-0.55 - p[K.t1]) * s * (1 - c.tuck); p[K.t1 + 1] *= 1 - s; }
    this.blink -= dt; if (this.blink < -0.14) this.blink = 1.5 + Math.random() * 4.5; const bl = this.blink < 0 ? 0.05 : 1;
    this.face.eye = Math.max(0, p[K.eye]) * bl; this.face.mouth = p[K.mouth]; this.face.pupil = Math.min(1, p[K.pupil] + night * 0.4);
    this.apply(p);
  }
  private apply(p: Pose): void {
    const b = this.rig.bones, r = (i: number, x: number, y = 0, z = 0): void => { b[i].rotation.x = x; b[i].rotation.y = y; b[i].rotation.z = z; };
    b[B.root].position.set(0, p[K.y], p[K.z]); r(B.root, 0, p[K.spin], p[K.roll]);
    const sq = 1 + p[K.squash]; b[B.spine].scale.set(sq, sq, 1); b[B.chest].scale.set(1 / sq, 1 / sq, 1);
    r(B.hips, p[K.hips], -p[K.spineYaw] * 0.3); r(B.spine, p[K.spine], p[K.spineYaw]); r(B.chest, p[K.chest], p[K.chestYaw]);
    r(B.neck, p[K.neck] + this.lookP * 0.4, p[K.neckYaw] + this.lookY * 0.4); r(B.head, p[K.head] + this.lookP * 0.6, p[K.headYaw] + this.lookY * 0.6, p[K.headRoll]);
    r(B.earL, -p[K.ears] * 0.5, -p[K.ears] * 0.7, -p[K.ears] * 0.45); r(B.earR, -p[K.ears] * 0.5, p[K.ears] * 0.7, p[K.ears] * 0.45);
    for (let i = 0; i < 5; i++) r(B.t1 + i, p[K.t1 + i], p[K.tailYaw] * (i === 0 ? 1 : 0.55) + p[K.tailWave] * (i * 0.32));
    // Legs reach for paw targets given in the body's own space, whatever the spine does.
    const chain = (i: number, parent: THREE.Matrix4 | null, out: THREE.Matrix4): void => { q0.setFromEuler(b[i].rotation); m0.compose(b[i].position, q0, one); if (parent) out.multiplyMatrices(parent, m0); else out.copy(m0); };
    chain(B.hips, null, mH); chain(B.spine, mH, mS); chain(B.chest, mS, mC);
    const hp = p[K.hips], cp = p[K.hips] + p[K.spine] + p[K.chest], by = p[K.y] * (Math.abs(p[K.roll]) > 1.5 ? 0 : 1);
    for (const L of LEG) {
      const par = L.front ? mC : mH, pitch = L.front ? cp : hp, rest = at[L.p], wrist = p[L.k + 3], S0 = b[L.u].position;
      let ty = rest[1] + p[L.k + 1] - by, tz = rest[2] + p[L.k + 2] - p[K.z] * (Math.abs(p[K.roll]) > 1.5 ? 0 : 1);
      if (!L.front) { ty += Math.sin(Math.max(0, wrist)) * 0.02; tz -= Math.sin(wrist) * 0.012; }
      v.set(rest[0] + p[L.k], ty, tz).applyMatrix4(inv.copy(par).invert()).sub(S0);
      const side = Math.atan2(v.x, Math.max(0.03, -v.y)) - (at[L.p][0] - at[L.u][0]) / 0.16; const l1 = L.s1[0], l2 = L.s2[0], len = Math.max(Math.abs(l1 - l2) + 0.012, Math.min(l1 + l2 - 0.002, Math.hypot(v.y, v.z)));
      const want = Math.atan2(v.z, -v.y), A = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + len * len - l2 * l2) / (2 * l1 * len)))), bend = L.front ? -1 : 1, up = want + bend * A;
      const ey = -Math.cos(up) * l1, ez = Math.sin(up) * l1, ty2 = -Math.cos(want) * len, tz2 = Math.sin(want) * len, low = Math.atan2(tz2 - ez, -(ty2 - ey));
      const t1 = L.s1[1] - up, t2 = L.s2[1] - low - t1; b[L.u].rotation.set(t1, 0, Math.max(-0.8, Math.min(0.8, side))); b[L.l].rotation.set(t2, 0, 0); b[L.p].rotation.set(wrist - pitch - t1 - t2, 0, 0);
    }
  }
}
