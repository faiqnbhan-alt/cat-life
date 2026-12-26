import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { World } from '../game/world';
import { HUMAN_IDS } from '../game/types';
import { NORTH, ROOMS, WALLS, WALL_H, WALL_T, roomAt, type Opening, type WallLine } from './layout';
import { without } from './foliage';
import { RELIEF, relief } from './relief';
import { FLOORS, floorTexture, scratchTexture, wallTexture } from './textures';
import { mergeByMaterial } from './partGeometry';
import { doorMaterials, materials, nightGlow } from './materials';
import { doorAngle } from './doors';
import { doorFade, seeThrough } from './seeThrough';
import { FurnitureBuilder } from './builder';
import { GAPS } from '../config/skills';
import { rest } from '../characters/merge';

const wallOf = (x: number, z: number): string => { const r = ROOMS.find((q) => q.id === roomAt(x, z)); return !r || !r.indoor ? '#fff4e0' : r.wall; };
const c = new THREE.Color();
/** Middle of the house, front to back. */
const MID = (6 + NORTH) / 2;

/** Walls are plain boxes. Each face takes the colour of the room it looks into. */
function wallGeometry(): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [], t = WALL_T;
  const add = (w: WallLine, a: number, b: number, y0: number, y1: number): void => {
    if (b - a < 0.01 || y1 - y0 < 0.01) return;
    // A long wall is cut where one room ends and the next begins, so each piece has one colour.
    const cuts = [a, ...new Set(ROOMS.flatMap((r) => (w.axis === 'x' ? [r.x0, r.x1] : [r.z0, r.z1])))].filter((v) => v >= a && v < b).sort((m, n) => m - n); cuts.push(b);
    for (let i = 0; i < cuts.length - 1; i++) {
      const p = cuts[i], q = cuts[i + 1], mid = (p + q) / 2, l = q - p; if (l < 0.005) continue;
      const g = w.axis === 'x' ? new THREE.BoxGeometry(l, y1 - y0, t) : new THREE.BoxGeometry(t, y1 - y0, l); g.translate(w.axis === 'x' ? mid : w.at, (y0 + y1) / 2, w.axis === 'x' ? w.at : mid);
      const nor = g.attributes.normal, pos = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(nor.count * 3);
      for (let k = 0; k < nor.count; k++) {
        const nx = nor.getX(k), nz = nor.getZ(k), out = w.axis === 'x' ? nz : nx; let hex = '#fbf7ee';
        if (out !== 0) hex = w.axis === 'x' ? wallOf(mid, w.at + Math.sign(out) * 0.3) : wallOf(w.at + Math.sign(out) * 0.3, mid);
        c.set(hex); col.set([c.r, c.g, c.b], k * 3); uv.setXY(k, w.axis === 'x' ? pos.getX(k) : pos.getZ(k), pos.getY(k));
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); list.push(g);
    }
  };
  for (const w of WALLS) { let s = w.from - (w.axis === 'x' ? t / 2 : -t / 2); const e = w.to + (w.axis === 'x' ? t / 2 : -t / 2); for (const o of [...w.open].sort((x, y) => x.from - y.from)) { add(w, s, o.from, 0, WALL_H); add(w, o.from, o.to, 0, o.y0); add(w, o.from, o.to, o.y1, WALL_H); s = o.to; } add(w, s, e, 0, WALL_H); }
  return mergeGeometries(list) as THREE.BufferGeometry;
}
/** Skirting boards, door frames, window frames and sills. */
function trims(): FurnitureBuilder {
  const b = new FurnitureBuilder(), W = '#fbf8f0';
  for (const w of WALLS) {
    const box = (along: number, len: number, y: number, h: number, depth: number, off = 0, mat: 'paint' | 'metal' = 'paint', col = W): void => { if (w.axis === 'x') b.box(len, h, depth, along, y, w.at + off, mat, col, { round: 0.004 }); else b.box(depth, h, len, w.at + off, y, along, mat, col, { round: 0.004 }); };
    let s = w.from; const skirt = (a: number, e: number): void => { if (e - a > 0.05) for (const k of [1, -1]) box((a + e) / 2, e - a, 0.045, 0.09, 0.014, k * (WALL_T / 2 + 0.006)); };
    for (const o of [...w.open].sort((x, y) => x.from - y.from)) {
      if (o.y0 === 0) { skirt(s, o.from); s = o.to; }
      const m = (o.from + o.to) / 2, len = o.to - o.from, d = WALL_T + 0.05, metal = o.type === 'window' || o.type === 'slider', col = metal ? '#dfe5e8' : W, mt = metal ? 'metal' : 'paint';
      for (const x of [o.from, o.to]) box(x, 0.06, (o.y0 + o.y1) / 2, o.y1 - o.y0 + 0.06, d, 0, mt, col); box(m, len + 0.06, o.y1, 0.06, d, 0, mt, col);
      if (o.type === 'window') { box(m, len + 0.16, o.y0, 0.04, d + 0.1, 0, 'paint', W); box(m, 0.04, (o.y0 + o.y1) / 2, o.y1 - o.y0, 0.05, 0, mt, col); box(m, len, o.y0 + (o.y1 - o.y0) * 0.72, 0.03, 0.045, 0, mt, col); }
      if (o.type === 'slider') { box(m, 0.05, o.y1 / 2, o.y1, 0.06, 0, mt, col); box(o.from + len / 4, len / 2, 0.05, 0.07, 0.05, 0, mt, col); }
    }
    skirt(s, w.to);
  }
  return b;
}
/** Mouse-hole doors for Bella. The dark panel hides whatever has already gone through. */
function gaps(): FurnitureBuilder {
  const b = new FurnitureBuilder(), H = 0.2, R = 0.125, trim = '#b98352';
  for (const g of GAPS) for (const s of [1, -1]) { const x = g.at.x + s * (WALL_T / 2), z = g.at.z; b.torus(R + 0.012, 0.014, x, H, z, 'wood', trim, { ry: Math.PI / 2 }).box(0.03, H, 0.03, x, H / 2, z - R - 0.012, 'wood', trim).box(0.03, H, 0.03, x, H / 2, z + R + 0.012, 'wood', trim).cyl(R, R, 0.04, x, H, z, 'paper', '#120c0b', { rz: Math.PI / 2, seg: 28 }).box(0.04, H, R * 2, x, H / 2, z, 'paper', '#120c0b', { round: 0 }); }
  return b;
}
function glassPanes(): THREE.BufferGeometry {
  const l: THREE.BufferGeometry[] = []; const pane = (w: WallLine, o: Opening, a: number, b: number): void => { const g = new THREE.PlaneGeometry(b - a, o.y1 - o.y0); if (w.axis === 'z') g.rotateY(Math.PI / 2); g.translate(w.axis === 'x' ? (a + b) / 2 : w.at, (o.y0 + o.y1) / 2, w.axis === 'x' ? w.at : (a + b) / 2); l.push(g); };
  for (const w of WALLS) for (const o of w.open) { if (o.type === 'window') pane(w, o, o.from, o.to); if (o.type === 'slider') pane(w, o, o.from, (o.from + o.to) / 2); } return mergeGeometries(l) as THREE.BufferGeometry;
}

function Doors({ world }: { world: World }) {
  const refs = useRef<THREE.Group[]>([]);
  const geo = useMemo(() => world.doors.map((d) => { const b = new FurnitureBuilder(), l = d.len; b.box(l, 2.0, 0.04, l / 2, 1.01, 0, 'paint', '#f3efe4').box(l - 0.2, 0.8, 0.048, l / 2, 1.5, 0, 'paint', '#fbf8f0').box(l - 0.2, 0.62, 0.048, l / 2, 0.62, 0, 'paint', '#fbf8f0').box(0.22, 0.2, 0.052, l / 2, 0.14, 0, 'plastic', '#2fa58b', { round: 0.02 }); for (const s of [1, -1]) b.ball(0.024, 0.024, 0.024, l - 0.07, 1.0, s * 0.05, 'metal', '#d8b25a'); return mergeByMaterial([{ parts: b.parts }]); }), [world]);
  const mats = useMemo(() => world.doors.map((_, i) => doorMaterials(doorFade[i])), [world]);
  useFrame(() => { world.doors.forEach((d, i) => { const g = refs.current[i]; if (g) g.rotation.y = doorAngle(d); }); });
  return <>{world.doors.map((d, i) => <group key={i} position={[d.x, 0, d.z]} ref={(g) => { if (g) refs.current[i] = g; }}>{[...geo[i]].map(([m, g]) => <mesh key={m} geometry={g} material={mats[i][m]} castShadow receiveShadow />)}</group>)}</>;
}

/** Claw marks appear where a cat scratched, and fade as somebody repairs them. */
function Scars({ world }: { world: World }) {
  const mesh = useRef<THREE.InstancedMesh>(null), o = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => { const m = mesh.current; if (!m) return; let n = 0; for (const [f, list] of Object.entries(world.scars)) for (const s of list) { if (n >= 120) break; const flat = s.y < 0.05; o.position.set(s.x, s.y, s.z); o.rotation.set(flat ? -Math.PI / 2 : 0, flat ? 0 : s.yaw + Math.PI, flat ? s.x * 3 : Math.sin(s.x * 40) * 0.3, 'YXZ'); o.scale.setScalar(flat ? 0.3 : 0.15 + ((world.damage[f] ?? 0) / 100) * 0.08); o.updateMatrix(); m.setMatrixAt(n++, o.matrix); } m.count = n; m.instanceMatrix.needsUpdate = true; });
  return <instancedMesh ref={mesh} args={[undefined, undefined, 120]} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshStandardMaterial map={scratchTexture()} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-3} side={THREE.DoubleSide} roughness={0.9} /></instancedMesh>;
}
function Television({ world, bright }: { world: World; bright: boolean }) {
  const mat = useRef<THREE.MeshBasicMaterial>(null), light = useRef<THREE.PointLight>(null), cv = useMemo(() => { const e = document.createElement('canvas'); e.width = 256; e.height = 144; return e; }, []), tex = useMemo(() => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }, [cv]), acc = useRef(0);
  useFrame((_, dt) => {
    const on = world.tvOn; if (mat.current) mat.current.color.setScalar(on ? (bright ? 1 + nightGlow.value * 0.7 : 1) : 0.02); if (light.current) light.current.intensity = on ? 1.1 + Math.sin(world.clock * 7) * 0.25 : 0; acc.current += dt; if (!on || acc.current < 0.08) return; acc.current = 0;
    // A nature channel: birds and fish, chosen by the cats.
    const x = cv.getContext('2d') as CanvasRenderingContext2D, t = world.clock, sea = Math.floor(t / 14) % 2 === 0; const g = x.createLinearGradient(0, 0, 0, 144); g.addColorStop(0, sea ? '#2aa5c9' : '#8fd3f2'); g.addColorStop(1, sea ? '#0e4f77' : '#e9f6d8'); x.fillStyle = g; x.fillRect(0, 0, 256, 144);
    for (let i = 0; i < 6; i++) { const px = ((t * (18 + i * 6) + i * 70) % 320) - 30, py = 28 + i * 18 + Math.sin(t * 2 + i) * 7; x.fillStyle = ['#ffb930', '#e8436a', '#fff', '#ff8a4a', '#ffe08a', '#c9f0ff'][i]; x.beginPath(); if (sea) { x.ellipse(px, py, 13, 7, 0, 0, 7); x.moveTo(px - 11, py); x.lineTo(px - 21, py - 7); x.lineTo(px - 21, py + 7); } else { const f = Math.sin(t * 13 + i) * 9; x.moveTo(px, py); x.quadraticCurveTo(px - 9, py - f, px - 18, py - f * 0.4); x.lineTo(px - 9, py + 3); x.lineTo(px + 9, py - f * 0.4); x.closePath(); } x.fill(); } tex.needsUpdate = true;
  });
  return <group position={[-6.4, 1.0, -0.68]}><mesh position={[0, 0, -0.022]}><planeGeometry args={[1.31, 0.75]} /><meshBasicMaterial ref={mat} map={tex} toneMapped={false} /></mesh><pointLight ref={light} position={[0, 0, 0.6]} color="#a9d9ff" distance={5} decay={2} /></group>;
}

export function HouseView({ world, reflections, lamps, detail, garden }: { world: World; reflections: boolean; lamps: boolean; detail: boolean; garden: number }) {
  const walls = useMemo(wallGeometry, []), trim = useMemo(() => mergeByMaterial([{ parts: trims().parts }, { parts: gaps().parts }]), []), glass = useMemo(glassPanes, []);
  const furniture = useMemo(() => mergeByMaterial(garden ? without(world.house.parts, ['foliage', 'bloom', 'pond']) : world.house.parts), [world, garden]);
  useEffect(() => () => furniture.forEach((g) => g.dispose()), [furniture]);
  const floors = useMemo(() => ROOMS.filter((r) => r.floor !== 'grass').map((r) => { const f = FLOORS[r.floor], g = new THREE.PlaneGeometry(r.x1 - r.x0, r.z1 - r.z0); g.rotateX(-Math.PI / 2); g.translate((r.x0 + r.x1) / 2, r.id === 'balcony' ? 0.001 : 0, (r.z0 + r.z1) / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / f.size, p.getZ(i) / f.size); return { r, g, rough: f.rough }; }), []);
  const lampRefs = useRef<THREE.PointLight[]>([]);
  useEffect(() => { for (const m of Object.values(materials())) m.envMapIntensity = reflections ? 1 : 0.45; }, [reflections]);
  // People switch lights on where they are and off when they leave. The rest is moonlight.
  const rooms = useMemo(() => ROOMS.filter((r) => r.lamp).map((r) => ({ r, on: 0, mat: new THREE.MeshStandardMaterial({ color: '#fff6e6', emissive: '#ffcf87', emissiveIntensity: 0.1, roughness: 0.5 }) })), []);
  useFrame(({ camera }, dt) => {
    materials().glow.emissiveIntensity = 0.15 + nightGlow.value * (detail ? 3.4 : 2.2); const dusk = world.hour > 18.2 || world.hour < 6.6;
    for (const q of rooms) { const want = dusk && HUMAN_IDS.some((i) => world.humans[i].room === q.r.id && world.humans[i].state !== 'Sleep') ? 1 : 0; q.on += (want - q.on) * Math.min(1, dt * (want ? 9 : 3)); q.mat.emissiveIntensity = 0.1 + q.on * (detail ? 2.9 : 1.9); }
    // Only the lamps nearest the camera cast light. Every light costs time on every pixel.
    const near = rooms.filter((q) => q.on > 0.02).map((q) => ({ q, d: Math.hypot((q.r.lamp as [number, number])[0] - camera.position.x, (q.r.lamp as [number, number])[1] - camera.position.z) })).sort((a, b) => a.d - b.d);
    lampRefs.current.forEach((l, i) => { const k = near[i]; if (!k) { l.intensity = 0; return; } const [x, z] = k.q.r.lamp as [number, number]; l.position.set(x, 2.2, z); l.intensity = k.q.on * 5.2; });
  });
  const roof = useMemo(() => {
    const b = new FurnitureBuilder(), T = '#b5533c', deep = 6 - NORTH, half = deep / 2 + 0.45, slope = half / Math.cos(0.36), rise = half * Math.tan(0.36), y = 2.56 + rise / 2;
    for (const s of [1, -1]) { b.box(16.9, 0.12, slope, 0, y, MID + (s * half) / 2, 'paint', T, { rx: s * 0.36 }); for (let i = 0; i < 33; i++) b.box(0.07, 0.06, slope, -8.3 + i * 0.52, y + 0.09, MID + (s * half) / 2, 'paint', '#a0472f', { rx: s * 0.36, round: 0 }); for (let k = 0; k < 16; k++) b.box(0.13, rise / 16 + 0.004, 2 * half * (1 - (k + 1.6) / 16.6), s * 8, 2.56 + ((k + 0.5) * rise) / 16, MID, 'paint', '#fff4e0', { round: 0 }); }
    b.box(17, 0.16, 0.3, 0, 2.56 + rise + 0.06, MID, 'paint', '#8f3f2c'); return mergeByMaterial([{ parts: b.parts }]);
  }, []);
  const mats = materials(), wallMat = useMemo(() => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: wallTexture(), roughness: 0.88, shadowSide: THREE.DoubleSide, ...(detail ? { normalMap: relief('plaster'), normalScale: new THREE.Vector2(0.2, 0.2) } : { bumpMap: wallTexture(), bumpScale: 0.4 }) }); if (detail) m.defines = { ...RELIEF }; return seeThrough(m); }, [detail]);
  useEffect(() => () => wallMat.dispose(), [wallMat]);
  return (<>
    <group ref={rest}>
      <mesh geometry={walls} material={wallMat} castShadow receiveShadow />
      {[...trim].map(([m, g]) => <mesh key={m} geometry={g} material={mats[m]} castShadow receiveShadow />)}
      <mesh geometry={glass} renderOrder={3}><meshStandardMaterial color="#d6eef5" transparent opacity={0.16} roughness={0.03} depthWrite={false} side={THREE.DoubleSide} envMapIntensity={1.4} /></mesh>
      {floors.map(({ r, g, rough }) => <mesh key={r.id} geometry={g} receiveShadow><meshStandardMaterial key={`${detail}`} {...(detail ? { normalMap: relief(`floor-${r.floor}`), defines: { ...RELIEF } } : { bumpMap: floorTexture(r.floor), bumpScale: r.floor === 'marble' ? 0.15 : 0.5 })} map={floorTexture(r.floor)} color={r.tint} roughness={reflections ? rough : Math.max(0.5, rough)} envMapIntensity={reflections ? 0.9 : 0.4} /></mesh>)}
      <mesh position={[0, WALL_H + 0.05, MID]} castShadow receiveShadow><boxGeometry args={[16.14, 0.1, 6 - NORTH + 0.14]} /><meshStandardMaterial color="#fffaf0" roughness={0.95} shadowSide={THREE.DoubleSide} /></mesh>
      {[...roof].map(([m, g]) => <mesh key={m} geometry={g} material={mats[m]} castShadow />)}
      {[...furniture].map(([m, g]) => <mesh key={m} geometry={g} material={mats[m]} castShadow={m !== 'glass' && m !== 'water'} receiveShadow />)}
    </group>
    <group><Doors world={world} /><Scars world={world} /><Television world={world} bright={detail} />
      {[0, 1, 2, 3].slice(0, lamps ? 4 : 2).map((i) => <pointLight key={i} ref={(l) => { if (l) lampRefs.current[i] = l; }} color="#ffcb8a" distance={9} decay={1.6} intensity={0} />)}
      {rooms.map(({ r, mat }) => <mesh key={r.id} position={[(r.lamp as [number, number])[0], 2.42, (r.lamp as [number, number])[1]]} material={mat}><Pendant /></mesh>)}
    </group>
  </>);
}
function Pendant() { const g = useMemo(() => { const q = new THREE.SphereGeometry(0.16, 20, 12); q.scale(1, 0.62, 1); const n = q.attributes.position.count, a = new Float32Array(n * 3).fill(1); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; }, []); return <primitive object={g} attach="geometry" />; }
