import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CAT_IDS } from '../game/types';
import type { World } from '../game/world';
import { flowerGeometry, leafGeometry, leafMaterial, rng, sameBothSides, tagged, wind, type Puff } from './foliage';

/** The living part of the garden above Low: grass, flowers, trees and bushes. */
const LAWN = { x0: -8.92, x1: 7.92, z0: 6.08, z1: 14.92 }, COLS = 6, ROWS = 3, POND = { x: 2.3, z: 10.6 };
const STONES = Array.from({ length: 6 }, (_, i) => ({ x: -3 + i * 0.85, z: 7.5 + i * 0.62, r: 0.31 }));
/** Where grass may grow: not on the water, the stepping stones or the terraces. */
const free = (x: number, z: number, gap = 0): boolean => x > LAWN.x0 && x < LAWN.x1 && z > LAWN.z0 && z < LAWN.z1 && Math.hypot(x - POND.x, z - POND.z) > 1.24 + gap && !(z < 7.22 && x > -5.15 && x < -1.65) && !(z < 7.0 && x > 5.9) && STONES.every((s) => Math.hypot(x - s.x, z - s.z) > s.r + 0.015 + gap);
/** Slow patches across the lawn, thick and thin, warm and cool. */
const patch = (x: number, z: number): number => 0.5 + 0.28 * Math.sin(x * 1.25 + Math.sin(z * 1.9) * 1.3) + 0.22 * Math.sin(z * 1.7 - x * 0.6 + 2);
const cats = { value: CAT_IDS.map(() => new THREE.Vector3(0, -9, 0)) };

function tuft(): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], ix: number[] = [], n = 6;
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + 0.4, d = 0.006 + (k % 3) * 0.013, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.062 + ((k * 7) % 5) * 0.0135, lean = 0.016 + ((k * 3) % 4) * 0.011, turn = a + (k % 2 ? 0.7 : -0.5), cx = Math.cos(turn), cz = Math.sin(turn), first = pos.length / 3;
    // Three widths up the blade, and a tip that curls over.
    for (const [t, w] of [[0, 0.0042], [0.42, 0.0039], [0.78, 0.0025]]) for (const s of [-1, 1]) { pos.push(x + cx * lean * t * t - cz * w * s, h * (t - 0.1 * t * t), z + cz * lean * t * t + cx * w * s); nor.push(cx * 0.35 - cz * 0.3 * s, 1, cz * 0.35 + cx * 0.3 * s); uv.push(s * 0.5 + 0.5, t); }
    pos.push(x + cx * lean, h * 0.9, z + cz * lean); nor.push(cx * 0.5, 1, cz * 0.5); uv.push(0.5, 1); const f = first; ix.push(f, f + 1, f + 2, f + 1, f + 3, f + 2, f + 2, f + 3, f + 4, f + 3, f + 5, f + 4, f + 4, f + 5, f + 6);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
const SWAY = /* glsl */`
  uniform float uWind; uniform vec3 uCats[${CAT_IDS.length}];
  // A breeze that rolls across the lawn, and room made for a cat walking through.
  vec3 sway(vec3 root, float tip) {
    float gust = sin(uWind * 1.5 + root.x * 0.9 + root.z * 0.6) + 0.45 * sin(uWind * 3.3 + root.x * 2.6 - root.z * 1.4); vec3 o = vec3(0.8, 0.0, 0.55) * gust * 0.011 * tip * tip;
    for (int i = 0; i < ${CAT_IDS.length}; i ++) { vec2 d = root.xz - uCats[i].xz; float l = length(d), k = (1.0 - smoothstep(0.07, 0.32, l)) * (1.0 - smoothstep(0.05, 0.2, uCats[i].y)); o += vec3(d.x / max(l, 0.02) * 0.05, -0.045, d.y / max(l, 0.02) * 0.05) * k * tip; }
    return o;
  }`;
/** World movement brought back into an instance that is only turned and scaled. */
const LOCAL = 'transformed += (transpose(mat3(instanceMatrix)) * off) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz);';
function grassMaterial(perTile: number): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, side: THREE.DoubleSide, envMapIntensity: 0.4 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uWind = wind; s.uniforms.uCats = cats;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SWAY}\nvarying vec3 vBlade;`).replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 root = instanceMatrix[3].xyz; float far = distance(root, cameraPosition), rank = float(gl_InstanceID) / ${perTile.toFixed(1)};
        // Later blades of each tile are the first to go, and they shrink away instead of popping.
        float keep = mix(1.0, 0.2, smoothstep(2.6, 11.0, far)); transformed *= 1.0 - smoothstep(keep - 0.14, keep, rank); transformed.xz *= 1.0 + smoothstep(3.0, 11.0, far) * 0.9;
        vec3 off = sway(root, uv.y); ${LOCAL}
        float n = fract(sin(dot(root.xz, vec2(12.99, 78.23))) * 43758.5), p = 0.5 + 0.28 * sin(root.x * 1.25 + sin(root.z * 1.9) * 1.3) + 0.22 * sin(root.z * 1.7 - root.x * 0.6 + 2.0);
        vec3 low = mix(vec3(0.085, 0.21, 0.045), vec3(0.13, 0.25, 0.05), p), high = mix(vec3(0.3, 0.52, 0.12), vec3(0.47, 0.58, 0.16), p * 0.7 + n * 0.3); vBlade = mix(low, high, uv.y) * (0.84 + 0.32 * n); }`);
    s.fragmentShader = sameBothSides(s.fragmentShader).replace('#include <common>', '#include <common>\nvarying vec3 vBlade;').replace('#include <color_fragment>', 'diffuseColor.rgb = vBlade;');
  };
  const key = `grass|${perTile}`; m.onBeforeCompile.toString = () => key; m.customProgramCacheKey = () => key; return m;
}
function Grass({ amount }: { amount: number }) {
  const per = Math.ceil(amount / (COLS * ROWS)), tiles = useMemo(() => {
    const geo = tuft(), mat = grassMaterial(per), o = new THREE.Object3D(), r = rng(7), w = (LAWN.x1 - LAWN.x0) / COLS, d = (LAWN.z1 - LAWN.z0) / ROWS, list: { m: THREE.InstancedMesh; x: number; z: number; n: number }[] = [];
    for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
      const m = new THREE.InstancedMesh(geo, mat, per), x0 = LAWN.x0 + i * w, z0 = LAWN.z0 + j * d; let n = 0;
      for (let k = 0; k < per * 3 && n < per; k++) { const x = x0 + r() * w, z = z0 + r() * d, p = patch(x, z); if (!free(x, z) || r() > 0.42 + p * 0.75) continue; const s = (0.62 + r() * 0.5) * (0.72 + p * 0.5); o.position.set(x, -0.012, z); o.rotation.set(0, r() * 6.283, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(n++, o.matrix); }
      m.count = n; m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(x0 + w / 2, 0.06, z0 + d / 2), Math.hypot(w, d) / 2 + 0.1); m.matrixAutoUpdate = false; m.userData.n = n; list.push({ m, x: x0 + w / 2, z: z0 + d / 2, n });
    }
    return { list, geo, mat, half: Math.hypot(w, d) / 2 };
  }, [per]);
  useEffect(() => () => { tiles.geo.dispose(); tiles.mat.dispose(); for (const t of tiles.list) t.m.dispose(); }, [tiles]);
  // A tile further off draws only its first blades. The shader has already shrunk the others away.
  useFrame(({ camera }) => { for (const t of tiles.list) { const d = Math.max(0, Math.hypot(t.x - camera.position.x, t.z - camera.position.z) - tiles.half), k = 1 - 0.8 * THREE.MathUtils.smoothstep(d, 2.6, 11); t.m.count = Math.min(t.n, Math.ceil(per * k)); } });
  return <>{tiles.list.map(({ m }, i) => <primitive key={i} object={m} />)}</>;
}
/** Daisies in drifts across the lawn, and the blooms on bushes and in planters. */
function Flowers({ world, amount }: { world: World; amount: number }) {
  const mesh = useMemo(() => {
    const blooms = tagged(world.house.parts, 'bloom'), geo = flowerGeometry(), r = rng(31), o = new THREE.Object3D(), c = new THREE.Color(), at: { x: number; y: number; z: number; r: number; h: number; c: string; rx: number; rz: number; n?: THREE.Vector3 }[] = [], up = new THREE.Vector3(0, 1, 0);
    const puffs = tagged(world.house.parts, 'foliage').filter((p) => p.rx > 0.2), far = (b: Puff, p: Puff): number => Math.hypot((b.x - p.x) / p.rx, (b.y - p.y) / p.ry, (b.z - p.z) / p.rz);
    for (const b of blooms) {
      // On a bush each bloom sits on the outside of the leaves and faces away from them.
      const p = puffs.filter((q) => q.group === b.group).sort((q, w) => far(b, q) - far(b, w))[0]; if (!p) { at.push({ x: b.x, y: b.y - 0.01, z: b.z, r: b.rx * 1.3, h: 0.02, c: b.color, rx: (r() - 0.5) * 0.9, rz: (r() - 0.5) * 0.9 }); continue; }
      const n = new THREE.Vector3((b.x - p.x) / p.rx, Math.max(0.05, (b.y - p.y) / p.ry), (b.z - p.z) / p.rz).normalize(); at.push({ x: p.x + n.x * p.rx * 1.14, y: p.y + n.y * p.ry * 1.14, z: p.z + n.z * p.rz * 1.14, r: b.rx * 1.7, h: 0.03, c: b.color, rx: 0, rz: 0, n });
    }
    const drifts = Array.from({ length: 15 }, () => ({ x: LAWN.x0 + 0.5 + r() * (LAWN.x1 - LAWN.x0 - 1), z: LAWN.z0 + 0.5 + r() * (LAWN.z1 - LAWN.z0 - 1), c: ['#ffffff', '#fff6e8', '#ffd24a', '#f7a8c4', '#c9b3f0'][Math.floor(r() * 5)] }));
    for (let k = 0; k < amount * 4 && at.length < amount + blooms.length; k++) { const d = drifts[Math.floor(r() * drifts.length)], a = r() * 6.283, l = Math.sqrt(-Math.log(1 - r() * 0.97)) * 0.42, x = d.x + Math.cos(a) * l, z = d.z + Math.sin(a) * l; if (!free(x, z, 0.05)) continue; at.push({ x, y: -0.01, z, r: 0.017 + r() * 0.01, h: 0.085 + r() * 0.05, c: r() < 0.8 ? d.c : '#ffffff', rx: (r() - 0.5) * 0.35, rz: (r() - 0.5) * 0.35 }); }
    const tint = new Float32Array(at.length * 3), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide, envMapIntensity: 0.5 }); mat.defines = { STANDARD: '', BACKLIGHT: '0.5' };
    mat.onBeforeCompile = (s) => { s.uniforms.uWind = wind; s.uniforms.uCats = cats; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SWAY}\nattribute vec3 petal;`).replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = mix(vColor.rgb, petal, uv.x);').replace('#include <begin_vertex>', `#include <begin_vertex>\n{ vec3 off = sway(instanceMatrix[3].xyz, uv.y) * step(uv.y, 2.0); transformed += transpose(mat3(instanceMatrix)) * off / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)); }`); s.fragmentShader = sameBothSides(s.fragmentShader); };
    mat.onBeforeCompile.toString = () => 'flowers'; mat.customProgramCacheKey = () => 'flowers';
    const m = new THREE.InstancedMesh(geo, mat, at.length); at.forEach((f, i) => { o.position.set(f.x, f.y, f.z); o.rotation.set(f.rx, i * 2.4, f.rz); if (f.n) o.quaternion.setFromUnitVectors(up, f.n); o.scale.set(f.r, f.h, f.r); o.updateMatrix(); m.setMatrixAt(i, o.matrix); c.set(f.c); tint.set([c.r, c.g, c.b], i * 3); }); geo.setAttribute('petal', new THREE.InstancedBufferAttribute(tint, 3)); m.receiveShadow = true; m.computeBoundingSphere(); m.matrixAutoUpdate = false; return m;
  }, [world, amount]);
  useEffect(() => () => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.dispose(); }, [mesh]);
  return <primitive object={mesh} />;
}
/** `level` 1 to 3 is Medium to Ultra. */
export function Garden({ world, level, grass }: { world: World; level: number; grass: number }) {
  const leaves = useMemo(() => { const g = leafGeometry(tagged(world.house.parts, 'foliage'), [0, 1.7, 2.6, 3.4][level]); return new THREE.Mesh(g, leafMaterial(true)); }, [world, level]), last = useRef(0);
  useEffect(() => { leaves.castShadow = true; leaves.receiveShadow = true; leaves.matrixAutoUpdate = false; return () => { leaves.geometry.dispose(); (leaves.material as THREE.Material).dispose(); }; }, [leaves]);
  useFrame(() => { if (world.clock === last.current) return; last.current = world.clock; wind.value = world.clock; CAT_IDS.forEach((id, i) => { const p = world.cats[id].pos; cats.value[i].set(p.x, p.y, p.z); }); });
  return <group><primitive object={leaves} /><Grass amount={grass} /><Flowers world={world} amount={[0, 90, 220, 340][level]} /></group>;
}
