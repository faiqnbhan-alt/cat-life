import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LOOKS, type HumanConfig, type HumanLook } from '../config/humans';
import { ready } from '../characters/models';
import { buildSurface, makeSkeleton, mix3, rgb, type BoneDef, type P3, type Prim } from '../characters/sdf';

export const H = { root: 0, hips: 1, spine: 2, chest: 3, neck: 4, head: 5, aL: 6, eL: 7, hL: 8, aR: 9, eR: 10, hR: 11, tL: 12, kL: 13, fL: 14, tR: 15, kR: 16, fR: 17 } as const;
/** Modelled 1.7 m tall, then scaled. Arms rest slightly out from the body. */
export const HUMAN_BONES: BoneDef[] = [
  { name: 'root', parent: -1, at: [0, 0, 0] }, { name: 'hips', parent: 0, at: [0, 0.9, 0] }, { name: 'spine', parent: 1, at: [0, 1.02, 0] }, { name: 'chest', parent: 2, at: [0, 1.18, 0] }, { name: 'neck', parent: 3, at: [0, 1.385, -0.005] }, { name: 'head', parent: 4, at: [0, 1.45, 0.005] },
  { name: 'armL', parent: 3, at: [0.158, 1.335, 0] }, { name: 'elbowL', parent: 6, at: [0.268, 1.108, -0.005] }, { name: 'handL', parent: 7, at: [0.365, 0.9, 0.01] },
  { name: 'armR', parent: 3, at: [-0.158, 1.335, 0] }, { name: 'elbowR', parent: 9, at: [-0.268, 1.108, -0.005] }, { name: 'handR', parent: 10, at: [-0.365, 0.9, 0.01] },
  { name: 'thighL', parent: 1, at: [0.085, 0.87, 0] }, { name: 'kneeL', parent: 12, at: [0.09, 0.475, 0.008] }, { name: 'footL', parent: 13, at: [0.09, 0.075, -0.012] },
  { name: 'thighR', parent: 1, at: [-0.085, 0.87, 0] }, { name: 'kneeR', parent: 15, at: [-0.09, 0.475, 0.008] }, { name: 'footR', parent: 16, at: [-0.09, 0.075, -0.012] },
];
export const HEAD: P3 = [0, 1.575, 0.01];
export const EYE_AT: P3 = [0.042, 1.572, 0.108];
type Col = (p: P3, n: P3, tag: string) => [number, number, number];
const flatCol = (hex: string): Col => { const c = rgb(hex); return () => c; };

export interface HumanModel { bones: THREE.Bone[]; skeleton: THREE.Skeleton; root: THREE.Bone; body: THREE.BufferGeometry; shirt: THREE.BufferGeometry; scarf: THREE.BufferGeometry | null }
export function buildHuman(cfg: HumanConfig, L: HumanLook): HumanModel {
  const key = `human.${cfg.id}.${Object.entries(LOOKS).find(([, l]) => l === L)?.[0]}`, done = ready(`${key}.body`), doneShirt = ready(`${key}.shirt`); if (done && doneShirt) return { ...makeSkeleton(HUMAN_BONES), body: done, shirt: doneShirt, scarf: ready(`${key}.scarf`) };
  const w = cfg.build, parts: THREE.BufferGeometry[] = [];
  const cap = (bone: number, a: P3, b: P3, ra: number, rb = ra, tag = '', flat?: number): Prim => ({ bone, tag, a, b, ra, rb, flat }), ell = (bone: number, a: P3, r: P3, tag = '', pitch = 0): Prim => ({ bone, tag, a, r, pitch });
  const make = (prims: Prim[], color: Col, cell = 0.017, blend = 0.03, soft = 0.022): void => { parts.push(buildSurface(prims, { cell, blend, skinSoft: soft, color })); };
  const sides = [1, -1], bone = (s: number, l: number, r: number): number => (s > 0 ? l : r);

  // Head, neck and ears
  const skin = rgb(L.skin), blush = mix3(skin, rgb('#d8695a'), 0.32), sole = mix3(skin, rgb('#ffffff'), 0.12);
  make([ell(H.head, HEAD, [0.104, 0.122, 0.112], 'head'), ell(H.head, [0, 1.505, 0.03], [0.075, 0.062, 0.078], 'head'), ell(H.head, [0.052, 1.532, 0.06], [0.04, 0.036, 0.042], 'cheek'), ell(H.head, [-0.052, 1.532, 0.06], [0.04, 0.036, 0.042], 'cheek'), ell(H.head, [0, 1.545, 0.121], [0.0135, 0.0105, 0.0125], 'nose'), cap(H.head, [0, 1.576, 0.111], [0, 1.55, 0.119], 0.0075, 0.0085, 'nose'), cap(H.neck, [0, 1.35, -0.008], [0, 1.47, 0.0], 0.052, 0.048, 'neck'), ...(L.hair === 'headscarf' ? [] : sides.map((s) => ell(H.head, [s * 0.107, 1.565, 0.004], [0.014, 0.03, 0.02], 'ear')))],
    (p, _n, t) => (t === 'cheek' ? mix3(skin, blush, Math.max(0, 1 - Math.hypot(Math.abs(p[0]) - 0.062, p[1] - 1.535) * 26)) : t === 'nose' ? mix3(skin, blush, 0.14) : skin), 0.0105, 0.02, 0.02);
  // Forearms, hands and bare feet
  for (const s of sides) {
    const e = bone(s, H.eL, H.eR), h = bone(s, H.hL, H.hR), a = bone(s, H.aL, H.aR), f = bone(s, H.fL, H.fR), k = bone(s, H.kL, H.kR);
    make([...(L.sleeves === 'long' ? [cap(e, [s * 0.345, 0.942, 0.006], [s * 0.36, 0.91, 0.008], 0.024, 0.023)] : [cap(a, [s * 0.215, 1.215, -0.003], [s * 0.268, 1.108, -0.005], 0.036, 0.033), cap(e, [s * 0.268, 1.108, -0.005], [s * 0.36, 0.91, 0.008], 0.033, 0.024)]), ell(h, [s * 0.378, 0.868, 0.014], [0.022, 0.04, 0.032]), ...[-1, 0, 1, 2].map((i) => cap(h, [s * 0.386, 0.842, 0.008 + i * 0.0135], [s * 0.4, 0.795 + Math.abs(i - 0.5) * 0.006, 0.008 + i * 0.0145], 0.0088, 0.0072)), cap(h, [s * 0.372, 0.875, 0.04], [s * 0.374, 0.838, 0.06], 0.0098, 0.008)], flatCol(L.skin), 0.0088, 0.012, 0.012);
    make([cap(k, [s * 0.09, 0.2, -0.008], [s * 0.09, 0.07, -0.012], 0.034, 0.03), ell(f, [s * 0.09, 0.035, -0.02], [0.034, 0.035, 0.042]), cap(f, [s * 0.09, 0.04, -0.005], [s * 0.094, 0.024, 0.085], 0.033, 0.025, '', 1), ...[0, 1, 2, 3, 4].map((i) => ell(f, [s * (0.073 + i * 0.0122), 0.015, 0.128 - i * 0.006 - (i === 0 ? 0 : 0.003)], [i === 0 ? 0.0115 : 0.0078, 0.0125, 0.0155], 'toe'))], (_p, _n, t) => (t === 'toe' ? sole : skin), 0.0095, 0.014, 0.014);
  }
  // Shirt. Its pattern is drawn per pixel (see shirtMaterial), so edges stay crisp. Red marks sleeves, green the collar.
  const long = L.sleeves === 'long';
  const shirt = buildSurface([cap(H.chest, [0.07, 1.285, -0.004], [-0.07, 1.285, -0.004], 0.098 * w), ell(H.chest, [0, 1.2, 0.004], [0.158 * w, 0.14, 0.108 * w], 'torso'), ell(H.spine, [0, 1.05, 0.004], [0.148 * w, 0.16, 0.108 * w], 'torso'), ell(H.hips, [0, 0.93, 0.002], [0.163 * w, 0.17, 0.124 * w], 'torso'), { ...ell(H.hips, [0, 0.52, 0], [0.9, 0.318, 0.9]), cut: true }, cap(H.neck, [0, 1.33, -0.006], [0, 1.385, -0.006], 0.072, 0.06, 'collar'), { ...ell(H.neck, [0, 1.43, 0.0], [0.056, 0.05, 0.056]), cut: true },
    ...sides.flatMap((s) => { const a = bone(s, H.aL, H.aR), e = bone(s, H.eL, H.eR); return [cap(a, [s * 0.145, 1.325, -0.002], [s * 0.222, 1.2, -0.004], 0.064 * Math.sqrt(w), long ? 0.05 : 0.06, 'sleeve'), ...(long ? [cap(a, [s * 0.222, 1.2, -0.004], [s * 0.268, 1.108, -0.005], 0.05, 0.045, 'sleeve'), cap(e, [s * 0.268, 1.108, -0.005], [s * 0.356, 0.918, 0.008], 0.045, 0.036, 'sleeve')] : [])]; })],
  { cell: 0.0135, blend: 0.034, skinSoft: 0.03, color: (_p, _n, t) => [t === 'sleeve' ? 1 : 0, t === 'collar' ? 1 : 0, 0] });
  // Trousers or a long dress
  const low = flatCol(L.lowerColor);
  if (L.lower === 'dress') make([ell(H.hips, [0, 0.93, 0], [0.15 * w, 0.1, 0.112 * w]), cap(H.hips, [0, 0.9, 0], [0, 0.6, 0], 0.138 * w, 0.155), cap(H.tL, [0.045, 0.74, 0], [0.055, 0.5, 0], 0.125, 0.128), cap(H.tR, [-0.045, 0.74, 0], [-0.055, 0.5, 0], 0.125, 0.128), cap(H.kL, [0.055, 0.46, 0], [0.066, 0.165, 0], 0.128, 0.138), cap(H.kR, [-0.055, 0.46, 0], [-0.066, 0.165, 0], 0.128, 0.138), { ...ell(H.hips, [0, -0.04, 0], [0.6, 0.12, 0.6]), cut: true }], low, 0.019, 0.05, 0.06);
  else make([ell(H.hips, [0, 0.895, 0], [0.142 * w, 0.08, 0.106 * w]), ...sides.flatMap((s) => { const t = bone(s, H.tL, H.tR), k = bone(s, H.kL, H.kR); return [cap(t, [s * 0.078, 0.86, 0], [s * 0.09, 0.485, 0.006], 0.082 * w, 0.063), cap(k, [s * 0.09, 0.485, 0.006], [s * 0.09, 0.115, -0.01], 0.063, 0.057)]; })], low, 0.0165, 0.03, 0.026);
  // Hair
  const hc = rgb(L.hairColor), hi = mix3(hc, rgb('#6b4a36'), 0.35), hairCol: Col = (p, n) => mix3(hc, hi, Math.max(0, n[1]) * 0.5 + (Math.sin(p[0] * 130) + 1) * 0.12);
  if (L.hair !== 'headscarf') {
    const pr: Prim[] = [ell(H.head, [0, 1.602, -0.012], [0.116, 0.115, 0.118]), { ...ell(H.head, [0, 1.535, 0.1], [0.094, 0.1, 0.09]), cut: true }, { ...ell(H.head, [0, 1.46, 0.0], [0.13, 0.062, 0.13]), cut: true }];
    if (L.hair === 'curly') for (let i = 0; i < 34; i++) { const a = i * 2.4, v = 0.12 + (i / 34) * 0.9, r = Math.sqrt(1 - Math.min(1, v) ** 2); pr.push(ell(H.head, [Math.cos(a) * r * 0.112, 1.602 + v * 0.108 + (Math.sin(a) > 0.4 ? 0.006 : 0), Math.sin(a) * r * 0.112 - 0.006], [0.021, 0.019, 0.021])); }
    else for (let i = 0; i < 8; i++) { const x = -0.082 + i * 0.0225, x2 = x - 0.004; pr.push(cap(H.head, [x * 0.8 + 0.018, 1.688, 0.042], [x2, 1.622 - (i % 3) * 0.005, 0.116 * Math.sqrt(Math.max(0.1, 1 - (x2 / 0.112) ** 2)) * 0.93], 0.021, 0.0085)); }
    if (L.hair === 'long') for (const s of sides) pr.push(cap(H.head, [s * 0.09, 1.58, -0.03], [s * 0.1, 1.36, -0.035], 0.04, 0.03), cap(H.head, [0, 1.58, -0.08], [0, 1.32, -0.08], 0.07, 0.05));
    make(pr, hairCol, 0.0105, 0.016, 0.03);
  }
  // Headscarf: its own mesh so it can carry a print
  let scarf: THREE.BufferGeometry | null = null;
  if (L.hair === 'headscarf') scarf = buildSurface([
    ell(H.head, [0, 1.585, -0.006], [0.122, 0.135, 0.127]), cap(H.head, [0, 1.52, -0.02], [0, 1.45, -0.02], 0.112, 0.1), cap(H.neck, [0, 1.45, -0.01], [0, 1.37, 0.0], 0.1, 0.125), ell(H.chest, [0, 1.32, 0.0], [0.205 * w, 0.095, 0.135]), ell(H.chest, [0, 1.21, 0.04], [0.155 * w, 0.17, 0.098]), ell(H.chest, [0, 1.24, -0.04], [0.165 * w, 0.14, 0.095]),
    ...sides.map((s) => ell(s > 0 ? H.aL : H.aR, [s * 0.172, 1.285, 0], [0.066, 0.095, 0.085])), { ...ell(H.head, [0, 1.533, 0.13], [0.0735, 0.083, 0.085]), cut: true }, { ...ell(H.head, HEAD, [0.1055, 0.1235, 0.1135]), cut: true },
  ], { cell: 0.0125, blend: 0.035, skinSoft: 0.032, color: flatCol(L.scarf === 'floral' ? '#ffffff' : '#25252a') });

  const body = mergeGeometries(parts) as THREE.BufferGeometry; parts.forEach((g) => g.dispose()); for (const g of [body, shirt, scarf]) if (g) g.userData = {}; // people keep their colours, so no tags
  return { ...makeSkeleton(HUMAN_BONES), body, scarf, shirt };
}

/** Shirt pattern: 0 plain, 1 panelled tee, 2 sports jersey. */
export function shirtMaterial(L: HumanLook, style: 0 | 1 | 2, w: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { cA: { value: new THREE.Color(L.shirt) }, cB: { value: new THREE.Color(L.panel) }, cC: { value: new THREE.Color(L.trim) }, uW: { value: w } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR; varying vec3 vRN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = position; vRN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vR; varying vec3 vRN; uniform vec3 cA, cB, cC; uniform float uW;
      float ed(float v){ float a = fwidth(v) + 1e-5; return smoothstep(-a, a, v); }
      float bandd(float v, float lo, float hi){ return ed(v - lo) * ed(hi - v); }`).replace('#include <color_fragment>', `
      float ax = abs(vR.x), y = vR.y, sl = smoothstep(0.35, 0.65, vColor.r); vec3 col = cA;
      float along = (ax - 0.145) * 0.52 + (1.325 - y) * 0.85, curve = (0.114 + sin((y - 0.9) * 6.5) * 0.017) * uW;
      ${style === 0 ? '' : `
      float side = ed(ax - curve) * (1.0 - sl); vec3 torso = mix(cA, cB, side);
      ${style === 1 ? 'torso = mix(torso, cB, bandd(ax, 0.086, 0.106) * ed(y - 1.08) * (1.0 - sl));' : 'torso = mix(torso, cC, bandd(ax, curve - 0.008, curve) * (1.0 - sl)); torso = mix(torso, cA * 0.9, bandd(fract(y * 26.0), 0.0, 0.07) * (1.0 - side) * 0.7);'}
      vec3 arm = ${style === 1 ? 'cA' : 'mix(cA, cB, ed(vRN.y - 0.12 + vR.z * 2.0))'}; arm = mix(arm, ${style === 1 ? 'cA' : 'cC'}, bandd(along, 0.128, 0.134)); arm = mix(arm, cB, ed(along - 0.136)); arm = mix(arm, ${style === 1 ? 'cA' : 'cB'}, bandd(along, 0.146, 0.151));
      col = mix(torso, arm, sl);`}
      col = mix(col, ${style === 0 ? 'cA' : 'cB'}, ed(vColor.g - 0.5) * ed(y - 1.368));
      diffuseColor.rgb = col;`);
  };
  m.customProgramCacheKey = () => `shirt${style}`; return m;
}
