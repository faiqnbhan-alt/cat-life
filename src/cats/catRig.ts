import * as THREE from 'three';
import { COATS, type CatConfig, type CoatId } from '../config/cats';
import { buildSurface, makeSkeleton, mix3, rgb, wobble, type BoneDef, type P3, type Prim } from '../characters/sdf';

export const B = { root: 0, hips: 1, spine: 2, chest: 3, neck: 4, head: 5, earL: 6, earR: 7, t1: 8, t2: 9, t3: 10, t4: 11, t5: 12, flU: 13, flL: 14, flP: 15, frU: 16, frL: 17, frP: 18, hlU: 19, hlL: 20, hlP: 21, hrU: 22, hrL: 23, hrP: 24 } as const;
const leg = (n: string, sx: number, hind: boolean, p: number, i: number): BoneDef[] => hind
  ? [{ name: `${n}U`, parent: p, at: [sx * 0.05, 0.185, -0.135] }, { name: `${n}L`, parent: i, at: [sx * 0.062, 0.112, -0.1] }, { name: `${n}P`, parent: i + 1, at: [sx * 0.06, 0.058, -0.172] }]
  : [{ name: `${n}U`, parent: p, at: [sx * 0.046, 0.185, 0.118] }, { name: `${n}L`, parent: i, at: [sx * 0.05, 0.108, 0.1] }, { name: `${n}P`, parent: i + 1, at: [sx * 0.05, 0.03, 0.118] }];
export const CAT_BONES: BoneDef[] = [
  { name: 'root', parent: -1, at: [0, 0, 0] }, { name: 'hips', parent: 0, at: [0, 0.215, -0.13] }, { name: 'spine', parent: 1, at: [0, 0.225, -0.01] }, { name: 'chest', parent: 2, at: [0, 0.215, 0.105] },
  { name: 'neck', parent: 3, at: [0, 0.25, 0.165] }, { name: 'head', parent: 4, at: [0, 0.3, 0.205] }, { name: 'earL', parent: 5, at: [0.047, 0.378, 0.225] }, { name: 'earR', parent: 5, at: [-0.047, 0.378, 0.225] },
  { name: 't1', parent: 1, at: [0, 0.232, -0.195] }, { name: 't2', parent: 8, at: [0, 0.25, -0.262] }, { name: 't3', parent: 9, at: [0, 0.268, -0.33] }, { name: 't4', parent: 10, at: [0, 0.288, -0.396] }, { name: 't5', parent: 11, at: [0, 0.312, -0.458] },
  ...leg('fl', 1, false, 3, 13), ...leg('fr', -1, false, 3, 16), ...leg('hl', 1, true, 1, 19), ...leg('hr', -1, true, 1, 22),
];
export const HEAD_C: P3 = [0, 0.325, 0.24];
export const EYE: P3 = [0.0375, 0.334, 0.301];

function prims(c: CatConfig): Prim[] {
  const g = c.chub, t = c.tailThick * c.fluff, out: Prim[] = [];
  const cap = (bone: number, tag: string, a: P3, b: P3, ra: number, rb: number, fur: number, flat?: number): void => { out.push({ bone, tag, a, b, ra, rb, fur, flat }); };
  const ell = (bone: number, tag: string, a: P3, r: P3, fur: number, pitch = 0): void => { out.push({ bone, tag, a, r, fur, pitch }); };
  cap(B.hips, 'body', [0, 0.208, -0.145], [0, 0.206, -0.05], 0.076 * g, 0.074 * g, 0.9); cap(B.spine, 'body', [0, 0.205, -0.06], [0, 0.205, 0.05], 0.073 * g, 0.074 * g, 0.9); cap(B.chest, 'body', [0, 0.208, 0.04], [0, 0.215, 0.12], 0.076 * g, 0.07, 0.95);
  ell(B.spine, 'belly', [0, 0.178 - (g - 1) * 0.02, -0.035], [0.066 * g, 0.058 * g, 0.125], 0.9);
  ell(B.chest, 'ruff', [0, 0.215, 0.168], [0.058, 0.066, 0.046], 1.7); cap(B.neck, 'ruff', [0, 0.235, 0.15], [0, 0.295, 0.21], 0.06, 0.055, 1.5);
  ell(B.head, 'head', HEAD_C, [0.082, 0.07, 0.074], 0.62); ell(B.head, 'cheek', [0.047, 0.302, 0.247], [0.04, 0.035, 0.038], 0.95); ell(B.head, 'cheek', [-0.047, 0.302, 0.247], [0.04, 0.035, 0.038], 0.95);
  for (const s of [1, -1]) ell(B.head, 'muzzle', [s * 0.0165, 0.2985, 0.315], [0.0225, 0.0175, 0.021], 0.05); ell(B.head, 'muzzle', [0, 0.281, 0.299], [0.018, 0.0125, 0.021], 0.08); cap(B.head, 'bridge', [0, 0.338, 0.302], [0, 0.312, 0.325], 0.014, 0.0105, 0.03);
  for (const s of [1, -1]) cap(s > 0 ? B.earL : B.earR, s > 0 ? 'earL' : 'earR', [s * 0.046, 0.368, 0.226], [s * 0.066, 0.434, 0.218], 0.034, 0.0055, 0.24, 2.3);
  const tail: P3[] = [[0, 0.225, -0.175], [0, 0.25, -0.262], [0, 0.268, -0.33], [0, 0.288, -0.396], [0, 0.312, -0.458], [0, 0.333, -0.505]], tr = [0.026, 0.026, 0.027, 0.026, 0.023, 0.012];
  for (let i = 0; i < 5; i++) cap(B.t1 + i, 'tail', tail[i], tail[i + 1], tr[i] * c.tailThick, tr[i + 1] * c.tailThick, 1.5 + (i > 0 ? 0.6 : 0) * t);
  for (const s of [1, -1]) {
    const f = s > 0 ? B.flU : B.frU, h = s > 0 ? B.hlU : B.hrU, n = s > 0 ? 'L' : 'R';
    cap(f, `foreleg${n}`, [s * 0.044, 0.19, 0.118], [s * 0.05, 0.108, 0.1], 0.038, 0.026, 0.55); cap(f + 1, `foreleg${n}`, [s * 0.05, 0.108, 0.1], [s * 0.05, 0.035, 0.117], 0.026, 0.02, 0.4);
    ell(f + 2, `paw${n}`, [s * 0.05, 0.019, 0.13], [0.026, 0.019, 0.034], 0.14); for (const q of [-1, 0, 1]) ell(f + 2, `paw${n}`, [s * 0.05 + q * 0.0135, 0.014, 0.157 - Math.abs(q) * 0.005], [0.0095, 0.012, 0.0125], 0.05);
    ell(h, `thigh${n}`, [s * 0.05, 0.165, -0.125], [0.042 * Math.sqrt(g), 0.066, 0.06], 0.8); cap(h + 1, `hindleg${n}`, [s * 0.06, 0.115, -0.105], [s * 0.06, 0.06, -0.17], 0.032, 0.019, 0.45);
    cap(h + 2, `hindpaw${n}`, [s * 0.06, 0.052, -0.17], [s * 0.06, 0.018, -0.142], 0.0185, 0.018, 0.2); ell(h + 2, `hindpaw${n}`, [s * 0.06, 0.018, -0.118], [0.0245, 0.0178, 0.038], 0.14); for (const q of [-1, 0, 1]) ell(h + 2, `hindpaw${n}`, [s * 0.06 + q * 0.013, 0.013, -0.088 - Math.abs(q) * 0.005], [0.009, 0.0115, 0.0115], 0.05);
  }
  return out;
}

/** Coat patterns. The first three follow the reference photos. */
export function coatColor(id: CoatId): (p: P3, n: P3, tag: string) => [number, number, number] {
  const c = COATS[id], dark = rgb(c.dark), light = rgb(c.light), accent = rgb(c.accent), pink = rgb(c.skin);
  const edge = (v: number, s = 0.008): number => Math.max(0, Math.min(1, 0.5 + v / s));
  return ([x, y, z], n, tag) => {
    const w = wobble(x, y, z) * 0.007, hx = Math.abs(x), hy = y - HEAD_C[1], hz = z - HEAD_C[2], isHead = ['head', 'cheek', 'muzzle', 'bridge'].includes(tag), L = tag.endsWith('L');
    if (tag.startsWith('ear')) { const inner = n[2] > 0.35 && y > 0.381 && y < 0.419 && Math.abs(hx - 0.047 - (y - 0.375) * 0.3) < 0.017 - (y - 0.38) * 0.26; const outer = c.pattern === 'calico' ? (L ? dark : accent) : c.pattern === 'points' ? dark : dark; return inner ? mix3(pink, outer, 0.42) : outer; }
    const stripe = (f: number): number => Math.max(0, Math.sin(f)) ** 3;
    let t = 0; // 0 = light, 1 = dark
    let base = dark;
    switch (c.pattern) {
      case 'mask': {
        if (isHead) { const blaze = hx - (0.006 + Math.max(0, 0.05 - hy) * 0.2) + w * 0.6, low = hy + 0.013 + hx * 0.12 + w; t = hz > 0.01 ? Math.min(edge(blaze), edge(low + (hx > 0.055 ? 0.006 : 0))) : edge(hy + 0.03 + w); if (tag === 'muzzle') t = 0; }
        else if (tag === 'ruff') t = z > 0.14 && n[2] > -0.1 ? 0 : edge(y - 0.255 + w); else if (tag.startsWith('paw')) t = 0; else if (tag.startsWith('foreleg')) t = edge(y - (L ? 0.052 : 0.1) + w * 1.5); else if (tag.startsWith('hindpaw')) t = 0; else if (tag.startsWith('hindleg')) t = edge(y - 0.1 + w); else if (tag === 'tail') t = 1; else t = edge(y - 0.178 + w * 2 + (z > 0.09 ? -0.02 : 0));
        base = mix3(dark, accent, 0.35 + wobble(x * 0.4, y * 0.4, z * 0.4) * 0.35); break;
      }
      case 'patches': {
        if (isHead) { t = Math.min(edge(hx - 0.024 - Math.max(0, hz - 0.03) * 0.15 + w), edge(hy - (x > 0 ? -0.008 : 0.004) + w * 1.4)); if (hz < -0.02 && hy > 0) t = Math.max(t, edge(hy - 0.03 + w)); if (tag === 'muzzle' || tag === 'bridge') t = 0; }
        else if (tag === 'tail') t = 1; else if (tag === 'body' || tag.startsWith('thigh')) { const a = 0.062 - Math.hypot(x * 0.8 - 0.02, (z + 0.03) * 0.9, (y - 0.27) * 0.9), b = 0.075 - Math.hypot(x * 0.7 + 0.01, (z + 0.17) * 0.9, (y - 0.25) * 0.8); t = Math.max(edge(a + w * 2), edge(b + w * 2)); } else t = 0;
        break;
      }
      case 'bicolour': {
        if (isHead) { const blaze = hx - (0.003 + Math.max(0, 0.03 - hy) * 0.32) + w * 0.5; t = hz > 0.01 ? Math.min(edge(blaze), edge(hy + 0.012 + w)) : edge(hy + 0.02 + w); if (tag === 'muzzle') t = 0; base = mix3(dark, accent, stripe(x * 210 + 1.57) * (hy > 0.03 ? 0.75 : 0) + stripe(y * 190) * (hx > 0.05 ? 0.4 : 0)); }
        else if (tag === 'tail') { t = 1; base = mix3(dark, accent, stripe(z * 95) * 0.45); } else if (tag === 'ruff') t = edge(y - 0.31 + w); else if (tag.startsWith('foreleg')) t = L ? edge(0.018 - Math.abs(y - 0.075) + w) : 0; else if (tag.startsWith('paw')) t = 0; else if (tag.startsWith('hindpaw')) t = 0; else if (tag.startsWith('hindleg')) t = edge(y - 0.085 + w);
        else { t = Math.min(edge(y - 0.172 + w * 2), edge(0.075 - z + (y - 0.2) * 0.4 + w * 3)); base = mix3(dark, accent, stripe(z * 100 + hx * 22) * 0.5); }
        break;
      }
      case 'tabby': {
        t = tag === 'muzzle' || (isHead && hy < -0.022) || tag === 'belly' || tag.includes('paw') || (tag === 'ruff' && n[2] > 0.2) ? 0.12 : 1;
        base = isHead ? mix3(dark, accent, stripe(x * 210 + 1.57) * (hy > 0.025 ? 0.9 : 0) + stripe(y * 200 + hx * 60) * (hx > 0.045 ? 0.7 : 0)) : mix3(dark, accent, tag.includes('leg') ? stripe(y * 170) * 0.8 : stripe(z * 115 + hx * 25) * 0.8); if (!isHead && hx < 0.012 && y > 0.26) base = accent; break;
      }
      case 'calico': { const q = Math.sin(x * 41 + z * 17 + 1) + Math.sin(z * 33 - y * 21) + Math.sin(y * 29 + x * 23 + 2); t = isHead ? Math.min(edge(hy + 0.004 + w), edge(hx - 0.012 + w)) : edge(q * 0.02 - 0.008 + (y - 0.19) * 0.3 + w * 2); base = (isHead ? x > 0 : q > 1.35) ? dark : accent; if (tag === 'tail') { t = 1; base = z < -0.33 ? accent : dark; } if (tag.includes('paw') || tag === 'ruff' || tag === 'belly' || tag === 'muzzle') t = 0; break; }
      case 'points': t = isHead ? edge(0.05 - Math.hypot(x, hy + 0.012, (hz - 0.07) * 0.8) + w, 0.03) * 0.85 : tag === 'tail' ? 0.9 : tag.includes('paw') || tag.includes('leg') ? edge(0.085 - y, 0.09) * 0.85 : 0; break;
    }
    return mix3(light, base, t);
  };
}

export interface CatRig { bones: THREE.Bone[]; skeleton: THREE.Skeleton; root: THREE.Bone; base: THREE.BufferGeometry }
export function buildCat(c: CatConfig, coat: CoatId): CatRig {
  const s = makeSkeleton(CAT_BONES);
  return { ...s, base: buildSurface(prims(c), { cell: 0.0105, blend: 0.026, skinSoft: 0.0085, color: coatColor(coat) }) };
}
export function recolor(geo: THREE.BufferGeometry, coat: CoatId, c: CatConfig): void {
  const fresh = buildSurface(prims(c), { cell: 0.0105, blend: 0.026, skinSoft: 0.0085, color: coatColor(coat) }); (geo.attributes.color as THREE.BufferAttribute).copyArray(fresh.attributes.color.array as Float32Array); geo.attributes.color.needsUpdate = true;
}
