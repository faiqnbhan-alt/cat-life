import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Mat, Part } from './builder';

/** Turns furniture descriptions into merged geometry, one batch per material. */
/** These are blended from three directions in the shader, so the pattern flows round curves. */
export const SOFT: ReadonlySet<Mat> = new Set<Mat>(['fabric', 'leaf', 'shag']);
const UV_SCALE: Partial<Record<Mat, number>> = { wood: 0.9, fabric: 5, rattan: 9, paint: 1, shag: 2.2, paper: 2, leaf: 3, ceramic: 1 };
const col = new THREE.Color(), n = new THREE.Vector3(), v = new THREE.Vector3();

export function partGeometry(p: Part): THREE.BufferGeometry {
  let g: THREE.BufferGeometry; const [a, b, c] = p.size;
  if (p.shape === 'box') { const m = Math.min(a, b, c); g = p.round > 0.002 && m > 0.012 ? new RoundedBoxGeometry(a, b, c, p.round > 0.03 ? 3 : 1, Math.min(p.round, m * 0.49)) : new THREE.BoxGeometry(a, b, c); }
  else if (p.shape === 'cyl') g = new THREE.CylinderGeometry(a, b, c, p.seg);
  else if (p.shape === 'ball') { g = new THREE.SphereGeometry(1, p.seg, Math.max(6, Math.round(p.seg * 0.65))); g.scale(a, b, c); }
  else if (p.shape === 'torus') g = new THREE.TorusGeometry(a, b, 8, 28);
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
  if (SOFT.has(p.mat)) { const sp = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) { sp[i * 3] = pos.getX(i) + off; sp[i * 3 + 1] = pos.getY(i) + off * 0.7; sp[i * 3 + 2] = pos.getZ(i) + off * 1.3; } g.setAttribute('softPos', new THREE.BufferAttribute(sp, 3)); g.setAttribute('softNor', nor.clone()); }
  col.set(p.color); const cs = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) { cs[i * 3] = col.r; cs[i * 3 + 1] = col.g; cs[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(cs, 3));
  const e = new THREE.Euler(p.rot[0], p.rot[1], p.rot[2], 'YXZ'); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p.pos), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(1, 1, 1)));
  return g;
}
export function mergeByMaterial(list: { parts: Part[]; x?: number; z?: number; r?: number }[]): Map<Mat, THREE.BufferGeometry> {
  const by = new Map<Mat, THREE.BufferGeometry[]>();
  for (const f of list) for (const p of f.parts) { const g = partGeometry(p); if (f.r) g.rotateY((f.r * Math.PI) / 2); if (f.x || f.z) g.translate(f.x ?? 0, 0, f.z ?? 0); const l = by.get(p.mat); if (l) l.push(g); else by.set(p.mat, [g]); }
  const out = new Map<Mat, THREE.BufferGeometry>();
  by.forEach((l, m) => { const g = mergeGeometries(l); l.forEach((q) => q.dispose()); if (g) out.set(m, g); });
  return out;
}
