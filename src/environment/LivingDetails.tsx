import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { World } from '../game/world';
import type { MessType } from '../game/types';
import { COLLECTIBLES } from './layout';
import { FurnitureBuilder } from './builder';
import { mergeByMaterial } from './partGeometry';
import { materials } from './materials';

/** Messes, bowl contents, golden biscuits, the laser dot and heart puffs. */
const MESS: Record<MessType, (b: FurnitureBuilder) => void> = {
  poop: (b) => b.torus(0.028, 0.0165, 0, 0.016, 0, 'plastic', '#8a5a34', { rx: Math.PI / 2 }).ball(0.026, 0.017, 0.026, 0, 0.017, 0, 'plastic', '#8a5a34').torus(0.0165, 0.0135, 0, 0.037, 0, 'plastic', '#94633a', { rx: Math.PI / 2 }).cyl(0.002, 0.014, 0.026, 0.002, 0.058, 0, 'plastic', '#9c6a40').ball(0.0062, 0.0075, 0.004, 0.012, 0.031, 0.036, 'plastic', '#ffffff').ball(0.0062, 0.0075, 0.004, -0.012, 0.031, 0.036, 'plastic', '#ffffff').ball(0.003, 0.004, 0.002, 0.012, 0.031, 0.0395, 'plastic', '#17171b').ball(0.003, 0.004, 0.002, -0.012, 0.031, 0.0395, 'plastic', '#17171b').torus(0.007, 0.0016, 0, 0.019, 0.043, 'plastic', '#4a2c16', { rz: 0 }),
  puddle: (b) => { for (const [x, z, r] of [[0, 0, 0.13], [0.09, 0.05, 0.08], [-0.08, 0.06, 0.07], [0.03, -0.09, 0.07]]) b.cyl(r, r, 0.004, x, 0.004, z, 'water', '#ffe06a', { seg: 22 }); },
  spill: (b) => { for (const [x, z, r] of [[0, 0, 0.14], [0.11, -0.03, 0.07], [-0.09, 0.07, 0.08], [0.16, 0.08, 0.03]]) b.cyl(r, r, 0.004, x, 0.004, z, 'water', '#8fd0e6', { seg: 22 }); },
  shards: (b) => { for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.02 + i * 0.011; b.box(0.022 + (i % 3) * 0.011, 0.005, 0.017 + (i % 4) * 0.007, Math.sin(a) * r, 0.005 + (i % 3) * 0.003, Math.cos(a) * r, 'ceramic', i % 3 ? '#f4f1ea' : '#8fc7d6', { ry: a, rx: 0.2 * (i % 3), round: 0 }); } },
  fluff: (b) => { for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.015 + i * 0.012; b.ball(0.026 + (i % 3) * 0.008, 0.017, 0.024, Math.sin(a) * r, 0.013, Math.cos(a) * r, 'fabric', '#fffaf0', { seg: 7 }); } },
  rubbish: (b) => { b.ball(0.036, 0.03, 0.034, 0.05, 0.028, 0.02, 'paper', '#fbf9f2', { seg: 6 }).cyl(0.026, 0.026, 0.085, -0.07, 0.027, 0.03, 'metal', '#c9d2d5', { rz: Math.PI / 2, ry: 0.6 }).box(0.09, 0.012, 0.06, 0.02, 0.008, -0.07, 'paper', '#c99a63', { ry: 0.7 }).torus(0.045, 0.01, 0.12, 0.012, -0.04, 'plastic', '#ffcf3a', { rx: Math.PI / 2 }).ball(0.022, 0.02, 0.022, -0.02, 0.018, 0.1, 'plastic', '#e2492f').ball(0.03, 0.022, 0.028, -0.13, 0.02, -0.03, 'paper', '#ffe7a8', { seg: 6 }).cyl(0.03, 0.022, 0.06, 0.14, 0.03, 0.08, 'paper', '#ffffff', { rx: 1.4 }); },
  paws: (b) => { for (let i = 0; i < 4; i++) { const x = (i % 2 ? 1 : -1) * 0.03, z = -0.13 + i * 0.09; b.cyl(0.015, 0.015, 0.002, x, 0.003, z, 'paper', '#8f7f6a', { seg: 12 }); for (const k of [-1, 0, 1]) b.cyl(0.0062, 0.0062, 0.002, x + k * 0.013, 0.003, z + 0.02 - Math.abs(k) * 0.004, 'paper', '#8f7f6a', { seg: 8 }); } },
};
const SLOTS = 14;
export function LivingDetails({ world }: { world: World }) {
  const mats = materials(), geos = useMemo(() => Object.fromEntries((Object.keys(MESS) as MessType[]).map((k) => { const b = new FurnitureBuilder(); MESS[k](b); return [k, mergeByMaterial([{ parts: b.parts }])]; })) as Record<MessType, ReturnType<typeof mergeByMaterial>>, []);
  const messRef = useRef<THREE.Group>(null), pool = useMemo(() => { const root = new THREE.Group(); for (let i = 0; i < SLOTS; i++) { const s = new THREE.Group(); s.visible = false; s.matrixAutoUpdate = false; root.add(s); } return root; }, []);
  const bowls = useMemo(() => world.bowls.filter((b) => !b.endless).map((b) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.095, 0.03, 24), b.kind === 'food' ? new THREE.MeshStandardMaterial({ color: '#a4683a', roughness: 0.95, bumpScale: 3 }) : new THREE.MeshStandardMaterial({ color: '#9adcef', roughness: 0.04, transparent: true, opacity: 0.85 })); const s = b.spot; m.position.set(s.pos.x + Math.sin(s.yaw) * 0.27, 0.03, s.pos.z + Math.cos(s.yaw) * 0.27); const g = new THREE.Group(); g.add(m); if (b.kind === 'food') { const k = new THREE.InstancedMesh(new THREE.SphereGeometry(0.011, 7, 5), new THREE.MeshStandardMaterial({ color: '#b5763e', roughness: 0.9 }), 30), o = new THREE.Object3D(); for (let i = 0; i < 30; i++) { const a = i * 2.4, r = Math.sqrt(i / 30) * 0.085; o.position.set(m.position.x + Math.sin(a) * r, 0.049, m.position.z + Math.cos(a) * r); o.updateMatrix(); k.setMatrixAt(i, o.matrix); } g.add(k); } return { b, m, g }; }), [world]);
  const biscuits = useRef<THREE.Group[]>([]), dot = useRef<THREE.Mesh>(null);
  const fish = useMemo(() => { const b = new FurnitureBuilder(); b.ball(0.04, 0.022, 0.014, 0.008, 0, 0, 'glow', '#ffcf5a').cyl(0.002, 0.024, 0.032, -0.042, 0, 0, 'glow', '#ffc13a', { rz: -Math.PI / 2, seg: 10 }).ball(0.004, 0.004, 0.017, 0.028, 0.006, 0, 'plastic', '#5a3b12'); return mergeByMaterial([{ parts: b.parts }]); }, []);
  useFrame(({ camera }) => {
    const t = world.clock;
    pool.children.forEach((s, i) => { const m = world.messes[i]; s.visible = !!m; if (!m) return; if (s.name !== m.type) { s.name = m.type; s.clear(); geos[m.type].forEach((geo, q) => { const o = new THREE.Mesh(geo, mats[q]); o.receiveShadow = true; o.castShadow = q !== 'water'; s.add(o); }); } const k = Math.max(0.05, 1 - m.progress * 0.95), pop = Math.min(1, m.age * 4); s.position.set(m.x, m.y + 0.002, m.z); s.rotation.y = m.seed; s.scale.set(k * pop, m.type === 'poop' ? pop * (1 + Math.sin(Math.min(1, m.age) * 12) * 0.12 * Math.max(0, 1 - m.age)) * k : 1, k * pop); s.updateMatrix(); s.matrixWorldNeedsUpdate = true; });
    for (const { b, m, g } of bowls) { const f = b.level / 100; m.position.y = 0.014 + f * 0.022; m.visible = f > 0.03; const k = g.children[1] as THREE.InstancedMesh | undefined; if (k) { k.count = Math.ceil(f * 30); k.position.y = -0.03 + f * 0.022; k.visible = f > 0.03; } }
    const got = world.progress.sets.collectibles ?? []; COLLECTIBLES.forEach((c, i) => { const g = biscuits.current[i]; if (!g) return; g.visible = !got.includes(c.id) && Math.hypot(c.x - camera.position.x, c.z - camera.position.z) < 9; if (!g.visible) return; g.rotation.y = t * 1.6 + i; g.position.y = c.y + 0.07 + Math.sin(t * 2 + i) * 0.015; });
    if (dot.current) { dot.current.visible = !!world.laser; if (world.laser) dot.current.position.set(world.laser.pos.x, 0.03, world.laser.pos.z); }
  });
  return (<group><primitive ref={messRef} object={pool} />{bowls.map(({ g }, i) => <primitive key={i} object={g} />)}
    {COLLECTIBLES.map((c, i) => <group key={c.id} position={[c.x, c.y, c.z]} ref={(g) => { if (g) biscuits.current[i] = g; }}>{[...fish].map(([m, g]) => <mesh key={m} geometry={g} material={mats[m]} />)}</group>)}
    <mesh ref={dot} rotation={[-Math.PI / 2, 0, 0]} renderOrder={5}><circleGeometry args={[0.028, 16]} /><meshBasicMaterial color="#ff2b3d" toneMapped={false} /></mesh></group>);
}
