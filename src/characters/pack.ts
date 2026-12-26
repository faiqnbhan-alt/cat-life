import * as THREE from 'three';

/** Stores finished body meshes in one compact file: whole numbers instead of decimals, and
 *  only the change from one entry to the next, so it squeezes well. */
const MAGIC = 0x4d4c4331; // "1CLM"
interface Entry { n: number; i: number; lo: number[]; k: number[]; fur: number; tags: string[] | null; at: number }
/** Splits 16-bit steps into a plane of low bytes and a plane of high bytes. */
const steps = (v: ArrayLike<number>, stride: number): Uint8Array => { const n = v.length, o = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { let d = (v[i] - (i >= stride ? v[i - stride] : 0)) << 16 >> 16; d = (d << 1) ^ (d >> 31); o[i] = d & 255; o[n + i] = (d >> 8) & 255; } return o; };
const unsteps = (b: Uint8Array, at: number, n: number, stride: number): Uint16Array => { const o = new Uint16Array(n); for (let i = 0; i < n; i++) { const z = b[at + i] | (b[at + n + i] << 8), d = (z >>> 1) ^ -(z & 1); o[i] = d + (i >= stride ? o[i - stride] : 0); } return o; };
const byte = (v: ArrayLike<number>, k: number, add = 0): Uint8Array => Uint8Array.from(v, (x) => Math.max(0, Math.min(255, Math.round(x * k + add))));

export function packModels(models: Record<string, THREE.BufferGeometry>): Uint8Array {
  const head: Record<string, Entry> = {}, body: Uint8Array[] = []; let at = 0; const put = (b: Uint8Array): void => { body.push(b); at += b.length; };
  for (const [key, g] of Object.entries(models)) {
    const A = g.attributes, p = A.position.array, n = A.position.count, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], p[i]); hi[i % 3] = Math.max(hi[i % 3], p[i]); }
    const k = lo.map((l, i) => (hi[i] - l) / 65535 || 1), fur = Math.max(1e-6, ...A.fur.array), ix = (g.index as THREE.BufferAttribute).array, tags = (g.userData.tags as { names: string[]; of: Uint8Array } | undefined) ?? null;
    head[key] = { n, i: ix.length, lo, k, fur, tags: tags?.names ?? null, at };
    put(steps(Uint16Array.from(p, (v, i) => Math.round((v - lo[i % 3]) / k[i % 3])), 3)); put(steps(ix, 1)); put(byte(A.normal.array, 127, 128)); put(tags ? tags.of : byte(A.color.array, 255)); put(byte(A.fur.array, 255 / fur)); put(byte(A.skinIndex.array, 1)); put(byte(A.skinWeight.array, 255));
  }
  const h = new TextEncoder().encode(JSON.stringify(head)), out = new Uint8Array(12 + h.length + at), v = new DataView(out.buffer); v.setUint32(0, MAGIC); v.setUint32(4, h.length); v.setUint32(8, at); out.set(h, 12); let o = 12 + h.length; for (const b of body) { out.set(b, o); o += b.length; } return out;
}
export function unpackModels(file: Uint8Array): Map<string, THREE.BufferGeometry> {
  const v = new DataView(file.buffer, file.byteOffset, file.byteLength); if (file.length < 12 || v.getUint32(0) !== MAGIC || file.length !== 12 + v.getUint32(4) + v.getUint32(8)) throw new Error('Not a model file');
  const hl = v.getUint32(4), head = JSON.parse(new TextDecoder().decode(file.subarray(12, 12 + hl))) as Record<string, Entry>, b = file.subarray(12 + hl), out = new Map<string, THREE.BufferGeometry>();
  for (const [key, e] of Object.entries(head)) {
    let at = e.at; const { n } = e, q = unsteps(b, at, n * 3, 3); at += n * 6; const index = unsteps(b, at, e.i, 1); at += e.i * 2; const take = (c: number): Uint8Array => b.subarray(at, (at += c));
    const pos = new Float32Array(n * 3); for (let i = 0; i < pos.length; i++) pos[i] = q[i] * e.k[i % 3] + e.lo[i % 3];
    const nb = take(n * 3), nor = Float32Array.from(nb, (x) => (x - 128) / 127), cb = take(e.tags ? n : n * 3), fur = Float32Array.from(take(n), (x) => (x / 255) * e.fur), si = Uint16Array.from(take(n * 4)), sw = Float32Array.from(take(n * 4));
    for (let i = 0; i < n * 4; i += 4) { const s = sw[i] + sw[i + 1] + sw[i + 2] + sw[i + 3] || 1; for (let j = 0; j < 4; j++) sw[i + j] /= s; }
    const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(index, 1)); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(e.tags ? new Float32Array(n * 3) : Float32Array.from(cb, (x) => x / 255), 3)); g.setAttribute('fur', new THREE.BufferAttribute(fur, 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    if (e.tags) g.userData.tags = { names: e.tags, of: cb.slice() }; out.set(key, g);
  }
  return out;
}
