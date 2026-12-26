import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { World } from '../game/world';
import { leafGeometry, leafMaterial, rng, type Puff } from './foliage';
import { skyUniforms } from './sky';

/** The view beyond the fence above Low: three rows of hills, trees thinning into the distance
 *  and, early in the day, mist lying in the valley. */
const RIDGES = [{ r: 54, w: 13, h: 9.5, c: '#79b35c' }, { r: 70, w: 13, h: 15, c: '#8dbf86' }, { r: 87, w: 13, h: 23, c: '#a7cbb0' }];
const line = (a: number, i: number): number => 0.62 + 0.24 * Math.sin(a * 3 + i * 2.1) + 0.14 * Math.sin(a * 7 + i * 4.7) + 0.07 * Math.sin(a * 13 + i);
/** Height of the hills at an angle and distance from the house. */
function hill(a: number, r: number): { y: number; i: number } { let y = -9, i = 0; RIDGES.forEach((q, k) => { const d = (r - q.r) / q.w, v = -9 + q.h * line(a, k) * Math.exp(-d * d * 2.2) * 1.25 + 0.35 * Math.sin(a * 41 + r * 0.7); if (v > y) { y = v; i = k; } }); return { y, i }; }
function hills(): THREE.BufferGeometry {
  const n = 144, rows = 22, pos: number[] = [], col: number[] = [], ix: number[] = [], c = new THREE.Color(), d = new THREE.Color();
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, r = 40 + (j / rows) * 53, { y, i: k } = hill(a, r); pos.push(Math.cos(a) * r, y, Math.sin(a) * r); c.set(RIDGES[k].c).lerp(d.set('#c9cf86'), 0.22 + 0.22 * Math.sin(a * 9 + r * 0.35)).multiplyScalar(0.86 + 0.16 * Math.sin(a * 23 + r)); col.push(c.r, c.g, c.b); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; ix.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); const up = g.attributes.normal; if (up.getY(5) < 0) { for (let i = 0; i < up.count; i++) up.setXYZ(i, -up.getX(i), -up.getY(i), -up.getZ(i)); for (let i = 0; i < ix.length; i += 3) { const q = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = q; } g.setIndex(ix); } return g;
}
/** Trees beyond the fence. The furniture version of these is drawn on Low. */
export const FAR_TREES = Array.from({ length: 46 }, (_, i) => { const a = i * 2.399, r = 21 + ((i * 29) % 36), x = Math.cos(a) * r, z = Math.sin(a) * r; return { i, x, z, y: x > 9 ? -6.6 : -0.4, h: 2.6 + ((i * 7) % 5) * 0.5, skip: x < 9 && Math.abs(z) < 19 && x > -13 }; }).filter((t) => !t.skip);

const mistVertex = 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const mistFragment = /* glsl */`varying vec3 v; uniform vec3 b, m; uniform float t, uMist;
  float h21(vec2 p){ p = fract(p*vec2(123.34,345.45)); p += dot(p,p+34.345); return fract(p.x*p.y); }
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
  void main(){ float r = length(v.xz); vec2 p = v.xz * .16 + vec2(t * .05, t * .02); float n = vn(p) * .6 + vn(p * 2.3 + v.y * .3) * .4;
    float low = smoothstep(3.4, -2.5, v.y + (n - .5) * 3.) * smoothstep(-8., -5., v.y);
    gl_FragColor = vec4(mix(b, vec3(1.), .45), low * (.35 + n * .65) * uMist); 
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
/** `level` 1 to 3 is Medium to Ultra. */
export function Horizon({ world, level }: { world: World; level: number }) {
  const parts = useMemo(() => {
    const land = new THREE.Mesh(hills(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.3 }));
    const puffs: Puff[] = FAR_TREES.flatMap((t) => { const c = ['#5fa653', '#4f9a58', '#6fb35c'][t.i % 3], s = 0.85 + ((t.i * 5) % 4) * 0.12; return [{ x: t.x, y: t.y + t.h * 0.85, z: t.z, rx: 1.3 * s, ry: 1.15 * s, rz: 1.3 * s, color: c, group: t.i }, { x: t.x + Math.sin(t.i) * 0.8, y: t.y + t.h * 0.68, z: t.z + Math.cos(t.i) * 0.8, rx: 0.85 * s, ry: 0.7 * s, rz: 0.85 * s, color: c, group: t.i }]; });
    const trees = new THREE.Mesh(leafGeometry(puffs, [0, 1.3, 1.9, 2.4][level], 1.5), leafMaterial(false));
    // Woods on the slopes: plain round shapes are enough from this far away.
    const r = rng(53), count = [0, 170, 320, 460][level], woods = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.3 }), count), o = new THREE.Object3D(), c = new THREE.Color(), p = woods.geometry.attributes.position, q = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); q.multiplyScalar(1 + 0.13 * Math.sin(q.x * 5 + q.y * 7) * Math.cos(q.z * 6)); p.setXYZ(i, q.x, q.y, q.z); q.normalize(); woods.geometry.attributes.normal.setXYZ(i, q.x, q.y, q.z); }
    for (let i = 0; i < count; i++) { const copse = Math.floor(r() * 34), k = copse % 3, a = copse * 2.399 + (r() - 0.5) * 0.26, d = RIDGES[k].r - 7 + Math.sin(copse * 5.1) * 5 + (r() - 0.5) * 4, y = hill(a, d).y, s = 0.7 + r() * 0.9; o.position.set(Math.cos(a) * d, y + s * 0.5, Math.sin(a) * d); o.rotation.set(0, r() * 6, 0); o.scale.set(s, s * (0.9 + r() * 0.5), s); o.updateMatrix(); woods.setMatrixAt(i, o.matrix); woods.setColorAt(i, c.set(['#5b9a55', '#6ba968', '#86b58e'][k]).multiplyScalar(0.8 + r() * 0.35)); }
    const strength = { value: 0 }, mistMat = new THREE.ShaderMaterial({ uniforms: { ...skyUniforms, uMist: strength }, vertexShader: mistVertex, fragmentShader: mistFragment, transparent: true, depthWrite: false, side: THREE.BackSide }), mist = new THREE.Group();
    // Rings well outside the fence, so mist can never reach the house.
    [23, 31, 41, 52].slice(0, level + 1).forEach((d, i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(d, d, 12, 72, 1, true), mistMat); m.position.set(0, 0, 0); m.renderOrder = -4 - i; mist.add(m); });
    const root = new THREE.Group(); root.add(land, trees, woods, mist); root.traverse((n) => { n.updateMatrix(); n.matrixAutoUpdate = false; }); return { root, mist, strength };
  }, [level]);
  useEffect(() => () => parts.root.traverse((n) => { if (n instanceof THREE.Mesh) { n.geometry.dispose(); (n.material as THREE.Material).dispose(); if (n instanceof THREE.InstancedMesh) n.dispose(); } }), [parts]);
  useFrame(() => { const h = world.hour, s = THREE.MathUtils.smoothstep; const k = s(h, 4.8, 6.2) * (1 - s(h, 7.8, 9.8)) + 0.3 * s(h, 17.6, 18.8) * (1 - s(h, 19.6, 21)); parts.strength.value = k * 0.5; parts.mist.visible = k > 0.01; });
  return <primitive object={parts.root} />;
}
