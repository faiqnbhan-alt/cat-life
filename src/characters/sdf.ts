import * as THREE from 'three';

/** Builds smooth organic bodies. Simple shapes attached to bones are blended into one
 *  distance field, turned into a mesh, and skinned to the nearest bones. */
export type P3 = [number, number, number];
export interface Prim {
  bone: number; tag: string;
  /** Rounded cone from a (radius ra) to b (radius rb), or an ellipsoid at a with radii r. */
  a: P3; b?: P3; ra?: number; rb?: number; r?: P3; pitch?: number;
  /** Squash along z, for ears and hands. */
  flat?: number;
  cut?: boolean; fur?: number;
}
export interface SurfaceOptions { cell: number; blend: number; skinSoft: number; color: (p: P3, n: P3, tag: string) => [number, number, number] }

const len = Math.hypot;
function primDist(q: Prim, x: number, y: number, z: number): number {
  if (q.flat) z = (z - q.a[2]) * q.flat + q.a[2];
  if (q.r) {
    let py = y - q.a[1], pz = z - q.a[2]; const px = x - q.a[0];
    if (q.pitch) { const c = Math.cos(-q.pitch), s = Math.sin(-q.pitch), t = py * c - pz * s; pz = py * s + pz * c; py = t; }
    const k0 = len(px / q.r[0], py / q.r[1], pz / q.r[2]), k1 = len(px / q.r[0] ** 2, py / q.r[1] ** 2, pz / q.r[2] ** 2);
    return k1 < 1e-9 ? -Math.min(...q.r) : (k0 * (k0 - 1)) / k1;
  }
  const b = q.b ?? q.a, r1 = q.ra ?? 0.01, r2 = q.rb ?? r1;
  const bx = b[0] - q.a[0], by = b[1] - q.a[1], bz = b[2] - q.a[2], l2 = bx * bx + by * by + bz * bz;
  const px = x - q.a[0], py = y - q.a[1], pz = z - q.a[2]; if (l2 < 1e-10) return len(px, py, pz) - r1;
  const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / l2)); return len(px - bx * t, py - by * t, pz - bz * t) - (r1 + (r2 - r1) * t);
}
const smin = (a: number, b: number, k: number): number => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

export function buildSurface(prims: Prim[], o: SurfaceOptions): THREE.BufferGeometry {
  const solid = prims.filter((p) => !p.cut), cuts = prims.filter((p) => p.cut);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of solid) for (const [q, r] of p.r ? [[p.a, Math.max(...p.r)] as const] : [[p.a, p.ra ?? 0] as const, [p.b ?? p.a, p.rb ?? p.ra ?? 0] as const]) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[i] - r); hi[i] = Math.max(hi[i], q[i] + r); }
  const c = o.cell, pad = c * 2.5, nx = Math.ceil((hi[0] - lo[0] + pad * 2) / c) + 1, ny = Math.ceil((hi[1] - lo[1] + pad * 2) / c) + 1, nz = Math.ceil((hi[2] - lo[2] + pad * 2) / c) + 1;
  const ox = lo[0] - pad, oy = lo[1] - pad, oz = lo[2] - pad;
  // Each shape sits inside a sphere. If even that sphere is too far to blend, the shape can be skipped.
  const orb = (p: Prim): [number, number, number, number] => { if (p.r) return [...p.a, Math.max(...p.r)]; const b = p.b ?? p.a, l = len(b[0] - p.a[0], b[1] - p.a[1], b[2] - p.a[2]); return [(p.a[0] + b[0]) / 2, (p.a[1] + b[1]) / 2, (p.a[2] + b[2]) / 2, l / 2 + Math.max(p.ra ?? 0, p.rb ?? p.ra ?? 0)]; };
  const so = solid.map(orb), k1 = o.blend;
  const field = (x: number, y: number, z: number): number => { let d = 1e9; for (let i = 0; i < solid.length; i++) { const q = so[i], ex = x - q[0], ey = y - q[1], ez = z - q[2], far = Math.sqrt(ex * ex + ey * ey + ez * ez) - q[3]; if (far > d + k1 && !solid[i].flat) continue; d = smin(d, primDist(solid[i], x, y, z), k1); } for (const p of cuts) d = -smin(-d, primDist(p, x, y, z), k1 * 0.6); return d; };
  const v = new Float32Array(nx * ny * nz), B = 4, reach = c * B * 1.9;
  // Test one point per block first. Blocks far from the surface keep that single value.
  for (let j = 0; j < nz; j += B) for (let i = 0; i < ny; i += B) for (let h = 0; h < nx; h += B) {
    const m = (B - 1) / 2, near = field(ox + (h + m) * c, oy + (i + m) * c, oz + (j + m) * c), skip = Math.abs(near) > reach;
    for (let jj = j; jj < Math.min(nz, j + B); jj++) for (let ii = i; ii < Math.min(ny, i + B); ii++) for (let hh = h; hh < Math.min(nx, h + B); hh++) v[hh + nx * (ii + ny * jj)] = skip ? near : field(ox + hh * c, oy + ii * c, oz + jj * c);
  }
  const at = (x: number, y: number, z: number): number => x + nx * (y + ny * z), id = new Int32Array(nx * ny * nz).fill(-1), pos: number[] = [], idx: number[] = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], cv = new Float32Array(8);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let m = 0; for (let q = 0; q < 8; q++) { cv[q] = v[at(x + (q & 1), y + ((q >> 1) & 1), z + (q >> 2))]; if (cv[q] < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) { if (((m >> a) & 1) === ((m >> b) & 1)) continue; const t = cv[a] / (cv[a] - cv[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    id[at(x, y, z)] = pos.length / 3; pos.push(ox + (x + sx / n) * c, oy + (y + sy / n) * c, oz + (z + sz / n) * c);
  }
  const quad = (a: number, b: number, d: number, e: number, flip: boolean): void => { if (a < 0 || b < 0 || d < 0 || e < 0) return; if (flip) idx.push(a, d, b, b, d, e); else idx.push(a, b, d, b, e, d); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const s = v[at(x, y, z)] < 0;
    if (s !== v[at(x + 1, y, z)] < 0) quad(id[at(x, y - 1, z - 1)], id[at(x, y, z - 1)], id[at(x, y - 1, z)], id[at(x, y, z)], !s);
    if (s !== v[at(x, y + 1, z)] < 0) quad(id[at(x - 1, y, z - 1)], id[at(x, y, z - 1)], id[at(x - 1, y, z)], id[at(x, y, z)], s);
    if (s !== v[at(x, y, z + 1)] < 0) quad(id[at(x - 1, y - 1, z)], id[at(x, y - 1, z)], id[at(x - 1, y, z)], id[at(x, y, z)], !s);
  }
  const N = pos.length / 3, nor = new Float32Array(N * 3), col = new Float32Array(N * 3), fur = new Float32Array(N), si = new Uint16Array(N * 4), sw = new Float32Array(N * 4), e = c * 0.35, names = [...new Set(solid.map((p) => p.tag))], of = new Uint8Array(N);
  const maxBone = Math.max(...prims.map((p) => p.bone)) + 1, bw = new Float32Array(maxBone);
  for (let i = 0; i < N; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], gx = 0, gy = 0, gz = 0;
    for (let it = 0; it < 3; it++) {
      gx = field(x + e, y, z) - field(x - e, y, z); gy = field(x, y + e, z) - field(x, y - e, z); gz = field(x, y, z + e) - field(x, y, z - e);
      const l = len(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; if (it === 2) break; const d = Math.max(-c, Math.min(c, field(x, y, z))); x -= gx * d * 0.8; y -= gy * d * 0.8; z -= gz * d * 0.8;
    }
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; nor.set([gx, gy, gz], i * 3);
    bw.fill(0); let best = solid[0], bd = 1e9, fs = 0, ft = 0;
    for (const p of solid) { const d = primDist(p, x, y, z), w = Math.exp(-Math.max(0, d + 0.004) / o.skinSoft); bw[p.bone] = Math.max(bw[p.bone], w); fs += w * w * (p.fur ?? 0); ft += w * w; if (d < bd) { bd = d; best = p; } }
    fur[i] = fs / (ft || 1); let sum = 0;
    for (let q = 0; q < 4; q++) { let b = 0; for (let j = 1; j < maxBone; j++) if (bw[j] > bw[b]) b = j; si[i * 4 + q] = b; sw[i * 4 + q] = bw[b]; sum += bw[b]; bw[b] = 0; }
    for (let q = 0; q < 4; q++) sw[i * 4 + q] /= sum;
    col.set(o.color([x, y, z], [gx, gy, gz], best.tag), i * 3); of[i] = names.indexOf(best.tag);
  }
  const g = new THREE.BufferGeometry(); g.setIndex(idx);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('fur', new THREE.BufferAttribute(fur, 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.userData.tags = { names, of };
  return g;
}
/** Paints a finished body again, without sculpting it again. */
export function paintSurface(g: THREE.BufferGeometry, color: SurfaceOptions['color']): THREE.BufferGeometry {
  const { names, of } = g.userData.tags as { names: string[]; of: Uint8Array }, p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < of.length; i++) (c.array as Float32Array).set(color([p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], [n[i * 3], n[i * 3 + 1], n[i * 3 + 2]], names[of[i]]), i * 3); c.needsUpdate = true; return g;
}
export const rgb = (hex: string): [number, number, number] => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const mix3 = (a: readonly number[], b: readonly number[], t: number): [number, number, number] => { const k = Math.max(0, Math.min(1, t)); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
/** Cheap smooth noise, for ragged fur edges. */
export const wobble = (x: number, y: number, z: number): number => (Math.sin(x * 91 + y * 47) + Math.sin(y * 83 - z * 61 + 1.3) + Math.sin(z * 97 + x * 39 + 2.1)) / 3;

export interface BoneDef { name: string; parent: number; at: P3 }
export function makeSkeleton(defs: BoneDef[]): { bones: THREE.Bone[]; skeleton: THREE.Skeleton; root: THREE.Bone } {
  const bones = defs.map((d) => { const b = new THREE.Bone(); b.name = d.name; return b; });
  defs.forEach((d, i) => { const p = d.parent >= 0 ? defs[d.parent].at : [0, 0, 0]; bones[i].position.set(d.at[0] - p[0], d.at[1] - p[1], d.at[2] - p[2]); if (d.parent >= 0) bones[d.parent].add(bones[i]); });
  bones[0].updateMatrixWorld(true);
  return { bones, skeleton: new THREE.Skeleton(bones), root: bones[0] };
}
