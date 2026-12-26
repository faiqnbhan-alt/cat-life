import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Mat, Part } from './builder';

/** Turns furniture descriptions into merged geometry, one batch per material. */
/** These are blended from three directions in the shader, so the pattern flows round curves. */
export const SOFT: ReadonlySet<Mat> = new Set<Mat>(['fabric', 'leaf', 'shag']);
const UV_SCALE: Partial<Record<Mat, number>> = { wood: 0.9, fabric: 5, rattan: 9, paint: 1, shag: 2.2, paper: 2, leaf: 3, ceramic: 1, cloth: 3 };
/** Cloth hanging from a rail: gathered at the top, opening out into rounder folds. */
function drape(w: number, h: number, deep: number, folds: number): THREE.BufferGeometry {
  const nx = folds * 8, ny = 18, g = new THREE.PlaneGeometry(w, h, nx, ny), p = g.attributes.position;
  // Rows sit closer together lower down, where a cat may push the cloth.
  for (let i = 0; i < p.count; i++) p.setY(i, h / 2 - h * Math.pow(Math.max(0, 0.5 - p.getY(i) / h), 0.65));
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w + 0.5, d = Math.max(0, 0.5 - p.getY(i) / h), a = u * folds * Math.PI * 2 + Math.sin(u * 9 + d * 1.6) * 0.5 * d; p.setZ(i, Math.sin(a) * deep * (0.55 + 0.45 * Math.sqrt(d)) * (0.8 + 0.2 * Math.sin(u * 17))); p.setX(i, (p.getX(i) + Math.cos(a) * 0.008 * d) * (0.94 + 0.06 * d)); }
  g.computeVertexNormals(); return g;
}
const col = new THREE.Color(), n = new THREE.Vector3(), v = new THREE.Vector3();

export function partGeometry(p: Part): THREE.BufferGeometry {
  let g: THREE.BufferGeometry; const [a, b, c] = p.size;
  if (p.shape === 'box') { const m = Math.min(a, b, c); g = p.round > 0.002 && m > 0.012 ? new RoundedBoxGeometry(a, b, c, p.round > 0.03 ? 3 : 1, Math.min(p.round, m * 0.49)) : new THREE.BoxGeometry(a, b, c); }
  else if (p.shape === 'cyl') g = new THREE.CylinderGeometry(a, b, c, p.seg);
  else if (p.shape === 'ball') { g = new THREE.SphereGeometry(1, p.seg, Math.max(6, Math.round(p.seg * 0.65))); g.scale(a, b, c); }
  else if (p.shape === 'torus') g = new THREE.TorusGeometry(a, b, 8, 28);
  else if (p.shape === 'drape') g = drape(a, b, c, p.seg);
  else g = new THREE.ConeGeometry(a, c, p.seg);
  if (g.index) { const h = g.toNonIndexed(); g.dispose(); g = h; }
  // World-scale texture coordinates, with the grain along the longest side.
  const pos = g.attributes.position, nor = g.attributes.normal, uv = new Float32Array(pos.count * 2), k = UV_SCALE[p.mat] ?? 1, off = (Math.abs(p.pos[0] * 7.3 + p.pos[2] * 3.1 + p.pos[1] * 5.7) % 1) * 3;
  const long = a >= b && a >= c ? 0 : b >= c ? 1 : 2;
  for (let i = 0; i < pos.count; i += 3) {
    n.set(0, 0, 0); for (let j = 0; j < 3; j++) n.add(v.fromBufferAttribute(nor, i + j)); const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    for (let j = 0; j < 3; j++) {
      v.fromBufferAttribute(pos, i + j); let s: number, t: number;
      if (ax >= ay && ax >= az) { s = v.z; t = v.y; if (long === 2) { const q = s; s = t; t = q; } } else if (ay >= az) { s = v.x; t = v.z; if (long === 0) { const q = s; s = t; t = q; } } else { s = v.x; t = v.y; if (long === 0) { const q = s; s = t; t = q; } }
      uv[(i + j) * 2] = s * k + off; uv[(i + j) * 2 + 1] = t * k + off * 0.7;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (SOFT.has(p.mat)) { const sp = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) { sp[i * 3] = pos.getX(i) + off; sp[i * 3 + 1] = pos.getY(i) + off * 0.7; sp[i * 3 + 2] = pos.getZ(i) + off * 1.3; } g.setAttribute('softPos', new THREE.BufferAttribute(sp, 3)); const sn = nor.clone(); if (p.mat === 'fabric' && p.shape === 'box' && p.round >= 0.05) sn.array.forEach((q, i) => { sn.array[i] = q * 2; }); /* twice as long: sewn along its edges */ g.setAttribute('softNor', sn); }
  const folds = p.shape === 'drape' ? Float32Array.from({ length: pos.count }, (_, i) => 0.86 + 0.14 * Math.min(1, Math.max(-1, pos.getZ(i) / c))) : [];
  col.set(p.color); const cs = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) { const k = p.shape === 'drape' ? folds[i] : 1; cs[i * 3] = col.r * k; cs[i * 3 + 1] = col.g * k; cs[i * 3 + 2] = col.b * k; } g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
  if (p.shape === 'drape') { const hang = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) hang.set([0, 1, pos.getZ(i)], i * 3); g.setAttribute('hang', new THREE.BufferAttribute(hang, 3)); }
  const e = new THREE.Euler(p.rot[0], p.rot[1], p.rot[2], 'YXZ'); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p.pos), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(1, 1, 1)));
  return g;
}
export function mergeByMaterial(list: { parts: Part[]; x?: number; z?: number; r?: number }[]): Map<Mat, THREE.BufferGeometry> {
  const by = new Map<Mat, THREE.BufferGeometry[]>();
  for (const f of list) for (const p of f.parts) { const g = partGeometry(p); if (f.r) { g.rotateY((f.r * Math.PI) / 2); const l = g.attributes.hang, a = (f.r * Math.PI) / 2; if (l) for (let i = 0; i < l.count; i++) l.setXY(i, Math.sin(a), Math.cos(a)); } if (f.x || f.z) g.translate(f.x ?? 0, 0, f.z ?? 0); const l = by.get(p.mat); if (l) l.push(g); else by.set(p.mat, [g]); }
  const out = new Map<Mat, THREE.BufferGeometry>();
  by.forEach((l, m) => { const g = mergeGeometries(l); l.forEach((q) => q.dispose()); if (g) out.set(m, g); });
  return out;
}
