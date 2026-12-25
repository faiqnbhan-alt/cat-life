import type { CatAnim } from '../game/types';

/** A pose is a flat list of numbers, so any two poses can be blended. Angles are in
 *  radians, distances in metres at rest scale. Paw values are offsets from standing. */
export const K = {
  y: 0, z: 1, roll: 2, spin: 3, hips: 4, spine: 5, chest: 6, neck: 7, head: 8, headYaw: 9, headRoll: 10, spineYaw: 11, chestYaw: 12,
  t1: 13, t2: 14, t3: 15, t4: 16, t5: 17, tailYaw: 18, tailWave: 19,
  flX: 20, flY: 21, flZ: 22, flP: 23, frX: 24, frY: 25, frZ: 26, frP: 27, hlX: 28, hlY: 29, hlZ: 30, hlP: 31, hrX: 32, hrY: 33, hrZ: 34, hrP: 35,
  eye: 36, mouth: 37, ears: 38, pupil: 39, neckYaw: 40, squash: 41,
} as const;
export const N = 42;
export type Pose = Float32Array;
type Ctx = { t: number; phase: number; speed: number; flat: boolean; seed: number };
const S = Math.sin, C = Math.cos, clamp01 = (v: number): number => Math.max(0, Math.min(1, v)), ease = (v: number): number => { const k = clamp01(v); return k * k * (3 - 2 * k); };
const set = (p: Pose, o: Partial<Record<keyof typeof K, number>>): void => { for (const k in o) p[K[k as keyof typeof K]] = o[k as keyof typeof K] as number; };
const add = (p: Pose, o: Partial<Record<keyof typeof K, number>>): void => { for (const k in o) p[K[k as keyof typeof K]] += o[k as keyof typeof K] as number; };
const LEGS = ['fl', 'fr', 'hl', 'hr'] as const;
type LegKey = (typeof LEGS)[number];
const lg = (p: Pose, l: LegKey, x: number, y: number, z: number, pitch = 0): void => { p[K[`${l}X`]] = x; p[K[`${l}Y`]] = y; p[K[`${l}Z`]] = z; p[K[`${l}P`]] = pitch; };

function stand(p: Pose, c: Ctx): void {
  set(p, { eye: 1, pupil: 0.5, t1: 0.35, t2: 0.1, t3: 0.1, t4: 0.1, t5: 0.15, tailYaw: S(c.t * 0.9 + c.seed) * 0.16, tailWave: S(c.t * 1.3 + c.seed) * 0.15, neck: -0.05, y: S(c.t * 2.2) * 0.0012, headYaw: S(c.t * 0.4 + c.seed) * 0.22 * clamp01(S(c.t * 0.23) * 3), headRoll: S(c.t * 0.31 + c.seed) * 0.05 });
}
function sit(p: Pose, c: Ctx): void {
  stand(p, c); set(p, { y: -0.112 + S(c.t * 2.1) * 0.001, z: 0.02, hips: -0.62, spine: -0.1, chest: 0.12, neck: 0.32, head: 0.22, t1: 0.3, t2: -0.1, t3: -0.12, t4: -0.08, t5: -0.05, tailYaw: 0.75, tailWave: 0.5 + S(c.t * 1.1) * 0.18 });
  lg(p, 'fl', -0.012, 0, -0.045); lg(p, 'fr', 0.012, 0, -0.045); lg(p, 'hl', 0.014, 0, 0.075); lg(p, 'hr', -0.014, 0, 0.075);
}
function loaf(p: Pose, c: Ctx): void {
  stand(p, c); set(p, { y: -0.106 + S(c.t * 1.6) * 0.0014, hips: 0.02, neck: -0.12, head: 0.08, t1: -0.42, t2: -0.1, t3: 0, t4: 0, t5: 0, tailYaw: 0.9, tailWave: 0.6, eye: 0.62, headYaw: S(c.t * 0.3 + c.seed) * 0.14 });
  lg(p, 'fl', -0.014, 0.004, -0.02, 0.2); lg(p, 'fr', 0.014, 0.004, -0.02, 0.2); lg(p, 'hl', 0.004, 0, 0.05); lg(p, 'hr', -0.004, 0, 0.05);
}
const GAIT: Record<'walk' | 'run', { off: [number, number, number, number]; duty: number; a: number; lift: number }> = { walk: { off: [0.25, 0.75, 0, 0.5], duty: 0.62, a: 0.055, lift: 0.028 }, run: { off: [0.52, 0.62, 0, 0.1], duty: 0.36, a: 0.092, lift: 0.05 } };
/** Distance covered by one full cycle of steps, so planted feet do not slide. */
export const cycleLength = (g: 'walk' | 'run'): number => (2 * GAIT[g].a) / GAIT[g].duty;
function gait(p: Pose, c: Ctx, g: 'walk' | 'run'): void {
  const q = GAIT[g];
  LEGS.forEach((l, i) => { const u = (((c.phase + q.off[i]) % 1) + 1) % 1; if (u < q.duty) lg(p, l, 0, 0, q.a - (u / q.duty) * 2 * q.a); else { const v = (u - q.duty) / (1 - q.duty); lg(p, l, 0, S(v * Math.PI) * q.lift, -q.a + ease(v) * 2 * q.a, S(v * Math.PI) * 0.7); } });
}
const A: Record<CatAnim, (p: Pose, c: Ctx) => void> = {
  idle: stand, sit, loaf,
  walk(p, c) { stand(p, c); gait(p, c, 'walk'); const w = c.phase * Math.PI * 2; add(p, { y: S(w * 2) * 0.003 - 0.004, roll: S(w) * 0.025 }); set(p, { spineYaw: S(w) * 0.05, chestYaw: -S(w) * 0.05, neck: -0.02 + S(w * 2) * 0.02, headYaw: 0, headRoll: 0, t1: 0.6, t2: 0.22, t3: 0.2, t4: 0.18, t5: -0.25, tailYaw: S(w) * 0.14, tailWave: S(w - 0.8) * 0.16 }); },
  run(p, c) { stand(p, c); gait(p, c, 'run'); const w = c.phase * Math.PI * 2; set(p, { y: -0.012 + S(w + 0.4) * 0.014, hips: S(w) * 0.16, spine: S(w + 0.5) * 0.18, chest: -S(w + 0.3) * 0.22, neck: 0.12 - S(w) * 0.08, head: -0.1, headYaw: 0, headRoll: 0, t1: 0.32, t2: 0.12, t3: 0.1, t4: 0.05, t5: 0.05, tailYaw: S(w * 0.5) * 0.1, tailWave: S(w) * 0.18, ears: 0.4, pupil: 0.8 }); },
  jump(p, c) { stand(p, c); const k = clamp01(c.t * 5); set(p, { hips: -0.18 * k, chest: 0.1, neck: -0.1, headYaw: 0, headRoll: 0, t1: 0.2, t2: 0, t3: 0.1, tailYaw: 0, pupil: 0.9, ears: 0.2 }); lg(p, 'fl', 0, 0.05 * k, 0.075 * k, -0.4); lg(p, 'fr', 0, 0.045 * k, 0.065 * k, -0.4); lg(p, 'hl', 0, 0.015, -0.085 * k, 0.9 * k); lg(p, 'hr', 0, 0.02, -0.075 * k, 0.9 * k); },
  land(p, c) { stand(p, c); set(p, { y: -0.05 * S(clamp01(c.t * 5) * Math.PI), hips: 0.12, neck: 0.1, pupil: 0.7 }); },
  eat(p, c) { stand(p, c); const b = S(c.t * 7.5); set(p, { y: -0.018, hips: 0.2, spine: 0.06, chest: 0.16, neck: 0.95 + b * 0.05, head: 0.02 + b * 0.09, headYaw: S(c.t * 1.1) * 0.08, headRoll: S(c.t * 2) * 0.06, mouth: 0.25 + Math.max(0, b) * 0.35, eye: 0.6, t1: 0.1, t2: 0, tailYaw: S(c.t) * 0.3 }); lg(p, 'fl', 0.012, 0, -0.012); lg(p, 'fr', -0.012, 0, -0.012); },
  drink(p, c) { A.eat(p, c); const b = S(c.t * 17); set(p, { neck: 1.0 + b * 0.015, head: 0.0 + b * 0.03, mouth: 0.22 + b * 0.12, headYaw: 0, headRoll: 0 }); },
  sleep(p, c) {
    const b = S(c.t * 1.25); set(p, { y: -0.124 + b * 0.0022, roll: 0.22, hips: 0.02, spineYaw: 0.68, chestYaw: 0.74, neckYaw: 0.5, neck: 0.5, head: 0.28, headYaw: 0.3, headRoll: -0.25, t1: -0.5, t2: -0.12, t3: 0, t4: 0, t5: 0, tailYaw: -0.75, tailWave: -0.8, eye: 0, mouth: 0, squash: b * 0.012 });
    lg(p, 'fl', -0.03, 0.012, 0, 0.3); lg(p, 'fr', 0.02, 0.012, 0.012, 0.3); lg(p, 'hl', -0.012, 0.01, 0.085); lg(p, 'hr', 0.0, 0.01, 0.08);
  },
  sleepBack(p, c) {
    const b = S(c.t * 1.15); set(p, { y: 0.315 + b * 0.002, roll: Math.PI - 0.22, neck: 0.25, head: -0.3, headYaw: 0.35, headRoll: 0.2, spineYaw: 0.16, chestYaw: 0.12, t1: 0.1, t2: 0, tailYaw: 0.5, tailWave: 0.3, eye: 0, mouth: 0.12, squash: b * 0.014 });
    lg(p, 'fl', 0.02, 0.055, 0.02, 1.2); lg(p, 'fr', -0.02, 0.062 + b * 0.002, 0.01, 1.3); lg(p, 'hl', 0.045, 0.03, -0.01, 0.5); lg(p, 'hr', -0.045, 0.036, -0.02, 0.5); if (S(c.t * 0.7) > 0.93) p[K.flY] += S(c.t * 40) * 0.006;
  },
  groom(p, c) {
    sit(p, c); const cyc = c.t % 5.2, b = S(c.t * 6.5);
    if (cyc < 3.2) { lg(p, 'fr', 0.024, 0.165 + b * 0.012, 0.012 + b * 0.008, -0.9); set(p, { neck: 0.62 + b * 0.05, head: 0.42 + b * 0.1, headYaw: -0.12, headRoll: 0.14, eye: 0.25, mouth: 0.2 + Math.max(0, b) * 0.2 }); }
    else { const s = S(c.t * 4); lg(p, 'fr', 0.012, 0.205 + s * 0.03, 0.02, -1.2); set(p, { neck: 0.52, head: 0.3 + s * 0.12, headRoll: -0.35, headYaw: -0.25, eye: 0.1 }); }
  },
  groomScratch(p, c) { sit(p, c); const b = S(c.t * 34); lg(p, 'hl', 0.03, 0.19 + b * 0.022, 0.19 + b * 0.01, -0.6); set(p, { roll: 0.12, neck: 0.4, head: 0.15, headRoll: 0.55 + b * 0.03, headYaw: 0.35, eye: 0.3, ears: 0.5, spineYaw: 0.18 }); },
  scratch(p, c) {
    if (c.flat) { stretch(p, c, 1); const b = S(c.t * 9); p[K.flZ] += b * 0.035; p[K.frZ] -= b * 0.035; p[K.flY] = Math.max(0, C(c.t * 9)) * 0.02; p[K.frY] = Math.max(0, -C(c.t * 9)) * 0.02; p[K.eye] = 0.8; p[K.mouth] = 0; return; }
    const b = S(c.t * 9.5), d = C(c.t * 9.5); stand(p, c); set(p, { y: -0.035, z: -0.02, hips: -0.95, spine: -0.12, chest: 0.05, neck: 0.42, head: 0.42, headYaw: 0, headRoll: 0, t1: 0.7, t2: 0, t3: 0.2, tailYaw: S(c.t * 3) * 0.3, pupil: 0.9, ears: 0.35 });
    lg(p, 'fl', 0, 0.3 + b * 0.045, 0.03 + Math.max(0, d) * 0.02, -1.2); lg(p, 'fr', 0, 0.3 - b * 0.045, 0.03 + Math.max(0, -d) * 0.02, -1.2); lg(p, 'hl', 0.012, 0, 0.02); lg(p, 'hr', -0.012, 0, 0.02);
  },
  play(p, c) {
    stand(p, c); const w = c.t * 5.5, u = clamp01(S(w) * 1.6), v = clamp01(S(w + Math.PI) * 1.6); set(p, { y: -0.03, hips: 0.26, spine: 0.04, chest: -0.02, neck: -0.02, head: 0.18, headYaw: S(w) * 0.12, headRoll: S(w * 0.5) * 0.2, t1: 0.75, t2: 0.2, tailYaw: S(c.t * 9) * 0.35, pupil: 1, ears: -0.1, roll: S(c.t * 11) * 0.025 });
    lg(p, 'fl', -0.012 * u, 0.075 * u, 0.045 + 0.04 * u, -0.5 * u); lg(p, 'fr', 0.012 * v, 0.075 * v, 0.045 + 0.04 * v, -0.5 * v);
  },
  pounce(p, c) {
    const u = (c.t % 1.5) / 1.5; stand(p, c);
    if (u < 0.55) { set(p, { y: -0.075, hips: 0.08, chest: -0.05, neck: 0, head: 0.1, headYaw: 0, headRoll: 0, spineYaw: S(c.t * 24) * 0.07, roll: S(c.t * 24) * 0.05, t1: 0.05, tailYaw: S(c.t * 14) * 0.4, pupil: 1, ears: 0.3 }); LEGS.forEach((l) => lg(p, l, 0, 0, l[0] === 'f' ? 0.03 : 0.02)); }
    else { const k = (u - 0.55) / 0.45, h = S(k * Math.PI); set(p, { y: h * 0.13 - 0.02, hips: -0.45 * C(k * Math.PI), chest: 0.1, neck: 0.25, head: 0.2, headYaw: 0, headRoll: 0, t1: 0.3, pupil: 1 }); lg(p, 'fl', 0, h * 0.16, 0.08 * h, -0.8 * h); lg(p, 'fr', 0, h * 0.15, 0.09 * h, -0.8 * h); lg(p, 'hl', 0, h * 0.1, -0.06 * h, 0.8 * h); lg(p, 'hr', 0, h * 0.1, -0.05 * h, 0.8 * h); }
  },
  hide(p, c) { loaf(p, c); set(p, { y: -0.1, z: 0.055, t1: -0.45, t2: -0.1, tailYaw: 1.7, tailWave: 0.3, neck: 0.14, head: -0.02, eye: 1.08, pupil: 1, ears: 0.75, headYaw: S(c.t * 0.8 + c.seed) * 0.3, headRoll: 0 }); lg(p, 'fl', 0, 0, 0.03); lg(p, 'fr', 0, 0, 0.03); },
  meow(p, c) { stand(p, c); const m = S(clamp01(c.t / 0.75) * Math.PI); set(p, { neck: -0.18 * m, head: -0.22 * m, mouth: m, eye: 1 - m * 0.55, headYaw: 0, headRoll: 0.06 * m }); },
  interact(p, c) { stand(p, c); const b = clamp01(S(c.t * 5) * 1.5); set(p, { neck: 0.05, head: 0.12, headRoll: S(c.t * 2.5) * 0.2, headYaw: 0, t1: 0.95, t2: 0.12, t3: 0.05, t4: -0.1, t5: -0.35, tailYaw: S(c.t * 4) * 0.1, eye: 0.8, roll: S(c.t * 2.5) * 0.04 }); lg(p, 'fr', 0.01, 0.075 * b, 0.075 * b, -0.35 * b); },
  toilet(p, c) { stand(p, c); set(p, { y: -0.106, z: 0.012, hips: -0.4, spine: 0.3, chest: 0.2, neck: -0.12, head: 0.06, headYaw: 0, headRoll: 0, t1: 0.75, t2: 0.32, t3: 0.2, tailYaw: S(c.t * 26) * 0.045, eye: 0.42 + 0.3 * clamp01(S(c.t * 1.4) * 4), ears: 0.45 }); lg(p, 'hl', 0.02, 0, 0.05); lg(p, 'hr', -0.02, 0, 0.05); lg(p, 'fl', 0, 0, -0.03); lg(p, 'fr', 0, 0, -0.03); },
  stretch(p, c) { stretch(p, c, S(clamp01(c.t / 1.15) * Math.PI)); },
  yawn(p, c) { loaf(p, c); const m = S(clamp01(c.t / 1.1) * Math.PI); set(p, { neck: -0.2 * m, head: -0.32 * m, mouth: m * 1.5, eye: 0.6 - m * 0.58, ears: m * 0.6 }); },
  tailChase(p, c) { A.run(p, { ...c, phase: c.t * 2.4 }); set(p, { spin: c.t * 7.5, spineYaw: 0.5, chestYaw: 0.55, neckYaw: 0.5, headYaw: 0.4, tailYaw: -0.5, tailWave: -0.5, pupil: 1 }); },
  sneeze(p, c) { stand(p, c); const a = clamp01(c.t * 2.2), b = c.t > 0.5 ? Math.exp(-(c.t - 0.5) * 6) : 0; set(p, { neck: -0.15 * a + b * 0.75, head: -0.25 * a + b * 0.5, eye: b > 0.1 ? 0 : 1 - a * 0.7, mouth: b * 0.5, y: -b * 0.02, headYaw: 0, ears: b * 0.6 }); },
};
function stretch(p: Pose, c: Ctx, k: number): void { stand(p, c); set(p, { y: -0.022 * k, hips: 0.42 * k, spine: -0.05 * k, chest: -0.12 * k, neck: -0.32 * k, head: -0.18 * k, headYaw: 0, headRoll: 0, eye: 1 - 0.85 * k, mouth: 0.12 * k, t1: 0.35 + 0.65 * k, t2: 0.2 }); lg(p, 'fl', 0, 0, 0.095 * k); lg(p, 'fr', 0, 0, 0.095 * k); lg(p, 'hl', 0, 0, -0.025 * k); lg(p, 'hr', 0, 0, -0.025 * k); }

export function catPose(out: Pose, anim: CatAnim, c: Ctx): void { out.fill(0); A[anim](out, c); }
