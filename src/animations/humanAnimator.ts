import type { Human } from '../game/world';
import type { HumanAnim } from '../game/types';
import { H, type HumanModel } from '../humans/humanRig';
import { J, JN, STRIDE, humanPose, type HPose } from './humanPoses';

export class HumanAnimator {
  private pose: HPose = new Float32Array(JN); private next: HPose = new Float32Array(JN); private from: HPose = new Float32Array(JN);
  private anim: HumanAnim | '' = ''; private t = 0; private mix = 1; private phase = 0; private last = 0; private blink = 2; private lookY = 0; private lookP = 0;
  face = { eye: 1, brow: 0, browIn: 0, smile: 0, open: 0 };
  constructor(private m: HumanModel, private seed: number, private scale: number) { const b = m.bones; for (const i of [H.aL, H.aR, H.tL, H.tR]) b[i].rotation.order = 'XZY'; for (const i of [H.eL, H.eR]) b[i].rotation.order = 'XYZ'; }
  update(h: Human, dt: number): void {
    if (h.anim !== this.anim) { this.from.set(this.pose); this.mix = this.anim === '' ? 1 : 0; this.anim = h.anim; this.t = 0; }
    this.t += dt; this.mix = Math.min(1, this.mix + dt / (h.anim === 'sleep' ? 0.9 : h.anim === 'sit' ? 0.5 : h.anim === 'react' ? 0.14 : 0.3));
    this.phase += Math.max(0, h.dist - this.last) / (STRIDE * this.scale); this.last = h.dist;
    humanPose(this.next, h.anim, { t: this.t, phase: this.phase, run: h.speed > 1.6, talk: h.say ? 1 : 0, seed: this.seed });
    const k = this.mix * this.mix * (3 - 2 * this.mix), p = this.pose; for (let i = 0; i < JN; i++) p[i] = this.from[i] + (this.next[i] - this.from[i]) * k;
    let ly = 0, lp = 0; if (h.look && h.anim !== 'sleep') { const dx = h.look.x - h.pos.x, dz = h.look.z - h.pos.z; let a = Math.atan2(dx, dz) - h.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); ly = Math.max(-1, Math.min(1, a)); lp = Math.max(-0.4, Math.min(0.55, Math.atan2(1.4 * this.scale + h.pos.y * 0.4 - h.look.y, Math.hypot(dx, dz) + 0.4) * 0.6)); }
    this.lookY += (ly - this.lookY) * Math.min(1, dt * 5); this.lookP += (lp - this.lookP) * Math.min(1, dt * 5);
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.6 + Math.random() * 4; const f = this.face; f.eye = Math.max(0, p[J.eye]) * (this.blink < 0 ? 0.05 : 1); f.brow = p[J.brow]; f.browIn = p[J.browIn]; f.smile = p[J.smile]; f.open = p[J.open];
    const b = this.m.bones, r = (i: number, x: number, y = 0, z = 0): void => { b[i].rotation.x = x; b[i].rotation.y = y; b[i].rotation.z = z; };
    b[H.root].position.set(0, p[J.y], p[J.z]); r(H.root, p[J.pitch], p[J.yaw], 0);
    r(H.hips, p[J.hips], p[J.twist] * 0.4, p[J.lean]); r(H.spine, p[J.spine], p[J.twist] * 0.3, -p[J.lean] * 0.6); r(H.chest, p[J.chest], p[J.twist] * 0.6, -p[J.lean] * 0.4);
    r(H.neck, p[J.neck] + this.lookP * 0.35, this.lookY * 0.4); r(H.head, p[J.head] + this.lookP * 0.65, p[J.headYaw] * (h.look ? 0.25 : 1) + this.lookY * 0.6, p[J.headRoll]);
    // The arms are modelled 26 degrees out from the body; 0.4 brings them down to the sides.
    r(H.aL, -p[J.sL], -p[J.iL], -0.4 + p[J.oL]); r(H.aR, -p[J.sR], p[J.iR], 0.4 - p[J.oR]); r(H.eL, -p[J.eL], 0, 0.02); r(H.eR, -p[J.eR], 0, -0.02); r(H.hL, p[J.wL]); r(H.hR, p[J.wR]);
    const hp = p[J.hips]; r(H.tL, -p[J.tL] - hp, 0, p[J.spL]); r(H.tR, -p[J.tR] - hp, 0, -p[J.spR]); r(H.kL, p[J.kL]); r(H.kR, p[J.kR]); r(H.fL, p[J.tL] - p[J.kL] - p[J.fL] * 1.0); r(H.fR, p[J.tR] - p[J.kR] - p[J.fR] * 1.0);
    if (h.anim === 'sleep') { b[H.fL].rotation.x = 0.35; b[H.fR].rotation.x = 0.3; }
  }
}
