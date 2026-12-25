import type { HumanAnim } from '../game/types';

/** Joint angles. Arm swing and thigh lift are positive towards the front. */
export const J = {
  y: 0, z: 1, pitch: 2, yaw: 3, hips: 4, spine: 5, chest: 6, twist: 7, lean: 8, neck: 9, head: 10, headYaw: 11, headRoll: 12,
  sL: 13, oL: 14, iL: 15, eL: 16, wL: 17, sR: 18, oR: 19, iR: 20, eR: 21, wR: 22, tL: 23, kL: 24, fL: 25, tR: 26, kR: 27, fR: 28, spL: 29, spR: 30,
  eye: 31, brow: 32, browIn: 33, smile: 34, open: 35,
} as const;
export const JN = 36;
export type HPose = Float32Array;
type Key = keyof typeof J;
interface Ctx { t: number; phase: number; run: boolean; talk: number; seed: number }
const S = Math.sin, c01 = (v: number): number => Math.max(0, Math.min(1, v)), ease = (v: number): number => { const k = c01(v); return k * k * (3 - 2 * k); };
const set = (p: HPose, o: Partial<Record<Key, number>>): void => { for (const k in o) p[J[k as Key]] = o[k as Key] as number; };
export const STRIDE = 1.12;

function stand(p: HPose, c: Ctx): void {
  const b = S(c.t * 1.7 + c.seed); set(p, { y: b * 0.002, chest: b * 0.012, oL: 0.06, oR: 0.06, eL: 0.16, eR: 0.16, sL: 0.02 + b * 0.012, sR: 0.02 - b * 0.012, lean: S(c.t * 0.5 + c.seed) * 0.018, headYaw: S(c.t * 0.37 + c.seed) * 0.28, head: 0.03 + S(c.t * 0.6) * 0.03, eye: 1, smile: 0.45 });
}
function sitBase(p: HPose, c: Ctx): void {
  stand(p, c); set(p, { y: -0.795, z: -0.05, hips: -0.12, spine: 0.06, tL: 1.42, tR: 1.42, kL: 1.4, kR: 1.4, fL: 0.02, fR: 0.02, spL: 0.09, spR: 0.09, sL: 0.5, sR: 0.5, eL: 0.75, eR: 0.75, iL: 0.25, iR: 0.25, oL: 0.05, oR: 0.05 });
}
function kneel(p: HPose, c: Ctx, k = 1): void { stand(p, c); set(p, { y: -0.42 * k, hips: 0.42 * k, spine: 0.3 * k, chest: 0.2 * k, neck: -0.25 * k, tL: 1.65 * k, kL: 1.75 * k, tR: 0.55 * k, kR: 1.95 * k, fR: -0.55 * k, fL: 0.0 }); }
const A: Record<HumanAnim, (p: HPose, c: Ctx) => void> = {
  stand,
  walk(p, c) {
    stand(p, c); const w = c.phase * Math.PI * 2, a = c.run ? 0.62 : 0.44, q = S(w); const knee = (ph: number): number => Math.max(0, S(ph + 0.35)) * (c.run ? 1.25 : 0.85) + 0.08;
    set(p, { y: -0.018 + Math.abs(Math.cos(w)) * 0.022 - (c.run ? 0.015 : 0), pitch: c.run ? 0.1 : 0.03, twist: -q * 0.09, tL: q * a, tR: -q * a, sL: -q * a * 0.85, sR: q * a * 0.85, eL: c.run ? 1.2 : 0.32, eR: c.run ? 1.2 : 0.32, headYaw: 0, head: 0.02 });
    p[J.kL] = knee(w + Math.PI / 2); p[J.kR] = knee(w - Math.PI / 2); p[J.fL] = -q * a * 0.25; p[J.fR] = q * a * 0.25;
  },
  sit: sitBase,
  sitEat(p, c) { sitBase(p, c); const u = (c.t % 3.4) / 3.4, k = ease(u < 0.3 ? u / 0.3 : u < 0.5 ? 1 : 1 - (u - 0.5) / 0.3); set(p, { sR: 0.35 + k * 0.49, oR: 0.1 + k * 0.13, eR: 1.25 + k * 1.05, iR: 0.5 + k * 0.85, sL: 0.3, eL: 1.25, iL: 0.55, spine: 0.14, neck: 0.12, open: u > 0.28 && u < 0.4 ? 0.5 : u > 0.5 ? Math.max(0, S(c.t * 11)) * 0.16 : 0 }); },
  sitPhone(p, c) { sitBase(p, c); phoneArms(p, c); },
  sitTV(p, c) { sitBase(p, c); const laugh = S(c.t * 0.45 + c.seed) > 0.86 ? 1 : 0; set(p, { hips: -0.26, spine: 0.02, head: -0.02, headYaw: S(c.t * 0.2) * 0.06, smile: 0.4 + laugh * 0.5, open: laugh * (0.3 + S(c.t * 16) * 0.15), chest: laugh * S(c.t * 16) * 0.03 }); },
  sleep(p, c) { const b = S(c.t * 1.1); set(p, { pitch: -Math.PI / 2, y: 0.115, z: 0.86, chest: b * 0.014, sL: 0.25, eL: 1.25, iL: 0.75, oL: 0.05, sR: 0.0, oR: 0.12, eR: 0.15, tL: 0.03, tR: 0.05, kL: 0.06, kR: 0.08, head: 0.05, headYaw: 0.35, eye: 0, smile: 0.25, open: Math.max(0, b) * 0.12 }); },
  phone(p, c) { stand(p, c); phoneArms(p, c); set(p, { lean: 0.03 }); },
  pet(p, c) { kneel(p, c); const s = S(c.t * 3.4); set(p, { sR: 0.95 + s * 0.13, eR: 0.42 - s * 0.12, iR: 0.12, wR: -0.35, sL: 0.75, eL: 1.05, iL: 0.35, head: 0.12, headYaw: 0, headRoll: S(c.t * 1.3) * 0.1, smile: 0.95, eye: 0.8, brow: 0.3 }); },
  clean(p, c) { stand(p, c); const s = S(c.t * 4.2); set(p, { hips: 0.2, spine: 0.16, twist: s * 0.24, sR: 0.72 + s * 0.2, eR: 0.75 - s * 0.16, iR: 0.42, sL: 0.98 + s * 0.18, eL: 0.85, iL: 0.55, tL: 0.24, kL: 0.32, tR: -0.12, kR: 0.18, fR: 0.06, head: 0.22, headYaw: 0, brow: -0.25, browIn: 0.35, smile: -0.1, y: -0.03 }); },
  investigate(p, c) { stand(p, c); set(p, { hips: 0.12, spine: 0.14, neck: 0.05, headYaw: S(c.t * 1.8) * 0.65, sL: 0.1, eL: 1.75, iL: 0.55, oL: 0.25, sR: 0.15, eR: 0.4, brow: 0.5, browIn: 0.15, smile: 0, tL: 0.1, kL: 0.12 }); },
  react(p, c) { stand(p, c); const k = ease(c.t * 5), j = S(c.t * 22) * Math.exp(-c.t * 2.4) * 0.12; set(p, { y: S(c01(c.t * 3.2) * Math.PI) * 0.045, hips: -0.08 * k, sL: 0.75 * k + j, sR: 0.75 * k - j, oL: 0.42 * k, oR: 0.42 * k, eL: 1.75 * k, eR: 1.75 * k, head: -0.08 * k, headYaw: 0, eye: 1.25, brow: 1, smile: -0.35, open: 0.85 * k }); },
  despair(p, c) {
    const k = ease((c.t - 0.4) * 1.6); kneel(p, c, k); p[J.tR] = 0.75 * k; p[J.tL] = 0.75 * k; p[J.kL] = 2.05 * k; p[J.kR] = 2.05 * k; p[J.fL] = -0.6 * k; p[J.y] = -0.43 * k; p[J.hips] = 0.05 * k;
    const sh = S(c.t * 7) * 0.12; set(p, { spine: -0.12 * k, chest: -0.12 * k, neck: -0.2 * k, sL: 1.1 + k * 1.1, sR: 1.1 + k * 1.1, oL: 0.35, oR: 0.35, eL: 1.95 - k * 0.6, eR: 1.95 - k * 0.6, iL: 0.3, iR: 0.3, head: -0.3 * k, headYaw: sh, eye: k > 0.6 ? 0.12 : 1.2, brow: 0.8, browIn: -0.75, smile: -1, open: 0.75 });
  },
  search(p, c) { const u = c.t % 2.4; kneel(p, c, ease(u * 2.5) * 0.92); set(p, { headYaw: S(c.t * 2.8) * 0.75, sL: 0.9, eL: 0.6, iL: 0.2, sR: 0.4, eR: 1.9, iR: 0.85, oR: 0.35, brow: 0.35, browIn: 0.25, smile: 0.15, head: 0.16 }); },
  interact(p, c) { stand(p, c); const k = ease(c.t * 3); set(p, { sR: 1.15 * k, eR: 0.45, iR: 0.12, wR: S(c.t * 7) * 0.2, sL: 0.6 * k, eL: 0.8, iL: 0.25, headYaw: 0, head: 0.1, hips: 0.06 * k }); },
  scold(p, c) { stand(p, c); const f = S(c.t * 11); set(p, { hips: 0.14, spine: 0.06, sR: 1.05, eR: 0.95, iR: 0.1 + f * 0.17, wR: 0.1, sL: -0.12, oL: 0.62, eL: 1.7, iL: 0.95, head: 0.16, headYaw: S(c.t * 5) * 0.1, brow: -0.6, browIn: 1, smile: -0.7, open: Math.max(0, S(c.t * 13)) * 0.45 }); },
  wave(p, c) { stand(p, c); set(p, { sR: 1.7, oR: 0.75, eR: 1.25, iR: S(c.t * 9) * 0.4, sL: 0.15, eL: 0.3, smile: 1, eye: 0.85, brow: 0.5, headYaw: 0, headRoll: 0.1, open: 0.2 }); },
  countdown(p, c) { stand(p, c); set(p, { sL: 1.1, sR: 1.1, oL: 0.19, oR: 0.19, eL: 2.12, eR: 2.12, iL: 1.12, iR: 1.12, neck: 0.12, head: 0.1, headYaw: 0, lean: S(c.t * 2.6) * 0.04, eye: 0, smile: 0.7, open: Math.max(0, S(c.t * 2.6)) * 0.3 }); },
  play(p, c) { kneel(p, c, 0.75); const s = S(c.t * 4.6); set(p, { sR: 1.02 + s * 0.24, eR: 0.5 + S(c.t * 4.6 + 1) * 0.24, iR: S(c.t * 2.9) * 0.42, sL: 0.6, eL: 1.1, iL: 0.35, smile: 1, brow: 0.45, open: 0.2, headYaw: S(c.t * 2.9) * 0.15 }); },
  talk(p, c) { stand(p, c); const g = S(c.t * 3.1 + c.seed), h = S(c.t * 2.3 + c.seed * 2); set(p, { sR: 0.52 + g * 0.16, eR: 1.35 + h * 0.22, iR: 0.2 + g * 0.2, sL: 0.3 + h * 0.12, eL: 1.05 + g * 0.16, iL: 0.25, headRoll: h * 0.07, headYaw: g * 0.1, smile: 0.65, brow: 0.25 + g * 0.25, open: Math.max(0, S(c.t * 12 + S(c.t * 3))) * 0.36 }); },
  cook(p, c) { stand(p, c); const a = c.t * 4.4; set(p, { hips: 0.08, spine: 0.08, sR: 0.88 + S(a) * 0.13, eR: 0.92 + Math.cos(a) * 0.13, iR: 0.25 + Math.cos(a) * 0.13, sL: 0.72, eL: 0.95, iL: 0.28, head: 0.24, headYaw: 0, smile: 0.35 }); },
};
function phoneArms(p: HPose, c: Ctx): void { set(p, { sR: 0, oR: 0.22, eR: 2.15, iR: 1.08, sL: -0.02, oL: 0.2, eL: 2.02, iL: 1.0 + Math.max(0, S(c.t * 6)) * 0.06, neck: 0.18, head: 0.26, headYaw: 0, headRoll: 0.03, smile: 0.3 + (S(c.t * 0.4 + c.seed) > 0.7 ? 0.5 : 0), eye: 0.72 }); }
export function humanPose(out: HPose, anim: HumanAnim, c: Ctx): void { out.fill(0); out[J.eye] = 1; A[anim](out, c); if (c.talk > 0 && anim !== 'sleep') out[J.open] = Math.max(out[J.open], c.talk * Math.abs(S(c.t * 13) * S(c.t * 7.3 + 1)) * 0.6); }
