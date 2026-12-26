import * as THREE from 'three';
import type { Part } from './builder';
import { seeThrough } from './seeThrough';

/** Trees, bushes and flowers for everything above Low. The furniture still says where each
 *  round ball of leaves goes; here it is covered in small cards with leaves cut out of them. */
export interface Puff { x: number; y: number; z: number; rx: number; ry: number; rz: number; color: string; group: number }
interface Placed { parts: Part[]; x?: number; z?: number; r?: number }
/** Every part with this tag, where it stands in the world. */
export function tagged(list: Placed[], tag: Part['tag']): Puff[] {
  const out: Puff[] = [], v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  list.forEach((f, group) => { for (const p of f.parts) if (p.tag === tag) { v.set(...p.pos).applyAxisAngle(up, ((f.r ?? 0) * Math.PI) / 2); const turn = (f.r ?? 0) % 2 === 1; out.push({ x: v.x + (f.x ?? 0), y: v.y, z: v.z + (f.z ?? 0), rx: p.size[turn ? 2 : 0], ry: p.size[1], rz: p.size[turn ? 0 : 2], color: p.color, group }); } });
  return out;
}
export const without = (list: Placed[], tags: Part['tag'][]): Placed[] => list.map((f) => (f.parts.some((p) => tags.includes(p.tag)) ? { ...f, parts: f.parts.filter((p) => !tags.includes(p.tag)) } : f));
export const rng = (seed: number) => (): number => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

let leaves: THREE.DataTexture | null = null;
/** One sprig: leaves fanning out from the middle, on a see-through background. */
function sprig(): THREE.DataTexture {
  if (leaves) return leaves; const s = 256, cv = document.createElement('canvas'); cv.width = cv.height = s; const c = cv.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D, r = rng(97); c.translate(s / 2, s / 2);
  for (let ring = 2; ring >= 0; ring--) { const n = [7, 11, 15][ring]; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + ring * 0.5 + r() * 0.35, l = 30 + r() * 8, d = 8 + ring * 31 + r() * 9, v = 188 + r() * 52 + (2 - ring) * 8; c.save(); c.rotate(a); c.translate(d, 0); c.rotate((r() - 0.5) * 0.7); const g = c.createLinearGradient(0, -17, 0, 17); g.addColorStop(0, `rgb(${v + 14},${v + 16},${v - 4})`); g.addColorStop(1, `rgb(${v - 30},${v - 22},${v - 40})`); c.fillStyle = g; c.beginPath(); c.moveTo(-l * 0.55, 0); c.bezierCurveTo(-l * 0.2, -24, l * 0.62, -19, l, 0); c.bezierCurveTo(l * 0.62, 19, -l * 0.2, 24, -l * 0.55, 0); c.fill(); c.strokeStyle = 'rgba(255,255,225,.4)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-l * 0.4, 0); c.lineTo(l * 0.8, 0); c.stroke(); c.restore(); } }
  c.fillStyle = 'rgb(150,156,136)'; c.beginPath(); c.arc(0, 0, 13, 0, 7); c.fill();
  // Leaf colour carries on under the clear parts, so no dark outline appears when it shrinks.
  const d = c.getImageData(0, 0, s, s).data, px = new Uint8Array(d.length); for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; for (let k = 0; k < 3; k++) px[i + k] = d[i + k] * a + [196, 202, 176][k] * (1 - a); px[i + 3] = d[i + 3]; }
  leaves = new THREE.DataTexture(px, s, s, THREE.RGBAFormat); leaves.colorSpace = THREE.SRGBColorSpace; leaves.generateMipmaps = true; leaves.minFilter = THREE.LinearMipmapLinearFilter; leaves.magFilter = THREE.LinearFilter; leaves.anisotropy = 4; leaves.needsUpdate = true; return leaves;
}
/** The wind, shared by everything that grows. */
export const wind = { value: 0 };

/** Cards facing outwards all over each ball, shaded as if the ball were smooth, around a dark
 *  core that closes the gaps. All in one mesh. */
export function leafGeometry(puffs: Puff[], cover: number, big = 1): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], ix: number[] = [], r = rng(4711), c = new THREE.Color(), n = new THREE.Vector3(), face = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
  const push = (v: THREE.Vector3, m: THREE.Vector3, s: number, t: number, k: number, warm: number): void => { pos.push(v.x, v.y, v.z); nor.push(m.x, m.y, m.z); uv.push(s, t); col.push(c.r * k * (1 + warm * 0.25), c.g * k * (1 + warm * 0.06), c.b * k * (1 - warm * 0.2)); };
  for (const b of puffs) {
    c.set(b.color); const mean = (b.rx + b.ry + b.rz) / 3, h = (0.055 + 0.2 * Math.pow(mean, 0.8)) * big * (mean < 0.1 ? 0.8 : 1), area = 4 * Math.PI * Math.pow((Math.pow(b.rx * b.ry, 1.6) + Math.pow(b.rx * b.rz, 1.6) + Math.pow(b.ry * b.rz, 1.6)) / 3, 1 / 1.6), count = Math.max(7, Math.round((area / (h * h * 4)) * cover)), mates = puffs.filter((o) => o !== b && o.group === b.group && Math.abs(o.x - b.x) < 2.5 && Math.abs(o.z - b.z) < 2.5);
    for (let i = 0; i < count; i++) {
      const y = 1 - ((i + 0.5) / count) * 2, a = i * 2.39996 + r() * 0.5, e = Math.sqrt(1 - y * y), out = 0.86 + r() * 0.2; n.set(Math.cos(a) * e, y, Math.sin(a) * e); p.set(b.x + n.x * b.rx * out, b.y + n.y * b.ry * out, b.z + n.z * b.rz * out);
      if (mates.some((o) => ((p.x - o.x) / o.rx) ** 2 + ((p.y - o.y) / o.ry) ** 2 + ((p.z - o.z) / o.rz) ** 2 < 0.5)) continue;
      const k = (0.72 + 0.5 * (y * 0.5 + 0.5)) * (0.88 + r() * 0.26), warm = Math.max(0, y) * 0.5 + r() * 0.35, size = h * (0.8 + r() * 0.45), first = pos.length / 3;
      face.set(n.x / b.rx, n.y / b.ry, n.z / b.rz).normalize().add(q.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.95)).normalize(); u.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(face).normalize().multiplyScalar(size); w.crossVectors(face, u);
      for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { q.copy(p).addScaledVector(u, s * 2 - 1).addScaledVector(w, t * 2 - 1); n.set((q.x - b.x) / b.rx ** 2, (q.y - b.y) / b.ry ** 2, (q.z - b.z) / b.rz ** 2).normalize(); push(q, n, s, t, k, warm); }
      ix.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
    if (mean > 0.12) { const m = 12, l = 7, first = pos.length / 3; for (let j = 0; j <= l; j++) for (let i = 0; i <= m; i++) { const t = (j / l) * Math.PI, a = (i / m) * 6.2832; n.set(Math.cos(a) * Math.sin(t), Math.cos(t), Math.sin(a) * Math.sin(t)); q.set(b.x + n.x * b.rx * 0.88, b.y + n.y * b.ry * 0.88, b.z + n.z * b.rz * 0.88); push(q, n, 0.5, 0.5, 0.84 + 0.2 * n.y, 0); } for (let j = 0; j < l; j++) for (let i = 0; i < m; i++) { const a = first + j * (m + 1) + i; ix.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return g;
}
/** Both sides of a leaf or blade are shaded alike. Otherwise half of them would turn black. */
export const sameBothSides = (f: string): string => f.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')).replace('#include <color_fragment>', '#ifdef USE_COLOR\ndiffuseColor.rgb *= clamp(vColor.rgb, 0.0, 1.6);\n#endif');
export function leafMaterial(hole: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: sprig(), vertexColors: true, roughness: 0.78, side: THREE.DoubleSide, alphaTest: 0.36, alphaToCoverage: true, envMapIntensity: 0.5 }); m.defines = { STANDARD: '', BACKLIGHT: '0.55' };
  m.onBeforeCompile = (s) => { s.uniforms.uWind = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float a = uWind * 1.1 + position.x * 0.7 + position.z * 0.9; transformed += vec3(sin(a), sin(a * 1.7) * 0.4, cos(a * 0.8)) * 0.014 * smoothstep(0.1, 1.6, position.y) + vec3(sin(uWind * 3.7 + position.y * 9.0 + position.x * 7.0)) * 0.0035; }'); s.fragmentShader = sameBothSides(s.fragmentShader); };
  const key = 'leaf-cards'; m.onBeforeCompile.toString = () => key; m.customProgramCacheKey = () => key; return hole ? seeThrough(m) : m;
}
/** A small flower: stem, petals and a round middle. uv.x marks the petals, which take their
 *  colour from the instance; uv.y is the height, for the wind. */
export function flowerGeometry(petals = 6): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], ix: number[] = []; const v = (x: number, y: number, z: number, n: [number, number, number], petal: number, c: [number, number, number]): number => { pos.push(x, y, z); nor.push(...n); uv.push(petal, y); col.push(...c); return pos.length / 3 - 1; };
  const green: [number, number, number] = [0.1, 0.27, 0.06], mid: [number, number, number] = [0.95, 0.55, 0.06], up: [number, number, number] = [0, 1, 0];
  for (const [dx, dz] of [[0.0016, 0], [0, 0.0016]]) { const a = v(-dx, 0, -dz, up, 0, green), b = v(dx, 0, dz, up, 0, green), c = v(dx, 1, dz, up, 0, green), d = v(-dx, 1, -dz, up, 0, green); ix.push(a, b, c, a, c, d); }
  for (let i = 0; i < petals; i++) { const a = (i / petals) * 6.2832, b = 0.33, at = (r: number, t: number, y: number): [number, number, number] => [Math.cos(a + t) * r, y, Math.sin(a + t) * r], n: [number, number, number] = [Math.cos(a) * 0.3, 0.95, Math.sin(a) * 0.3]; const o = v(...at(0.12, 0, 1), n, 0.8, [1, 1, 1]), l = v(...at(0.66, -b * 1.1, 1.0), n, 1, [1, 1, 1]), t = v(...at(1, 0, 0.94), n, 1, [1, 1, 1]), q = v(...at(0.66, b * 1.1, 1.0), n, 1, [1, 1, 1]); ix.push(o, t, l, o, q, t); }
  const top = v(0, 1.08, 0, up, 0, mid), ring: number[] = []; for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.2832; ring.push(v(Math.cos(a) * 0.27, 1.01, Math.sin(a) * 0.27, [Math.cos(a) * 0.8, 0.6, Math.sin(a) * 0.8], 0, [0.8, 0.4, 0.04])); } for (let i = 0; i < 7; i++) ix.push(top, ring[(i + 1) % 7], ring[i]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return g;
}
