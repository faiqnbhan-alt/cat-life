import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { World } from '../game/world';
import { FurnitureBuilder } from './builder';
import { ROOM_BY_ID } from './layout';
import { mergeByMaterial } from './partGeometry';
import { materials, nightGlow } from './materials';
import { floorTexture } from './textures';
import { Garden } from './Garden';
import { FAR_TREES, Horizon } from './Horizon';
import { Pond } from './Pond';
import { SUN, cosyRoom, indoor, installLighting } from './lighting';
import { at, film, plain, skyMaterial, skyUniforms, sunDirection } from './sky';

installLighting();

const tmp = new THREE.Color();

/** Sun, moon, sky, stars and house lights, all driven by the in-game clock. */
export function Daylight({ world, shadows, shadowSize, every, soft, rich }: { world: World; shadows: boolean; shadowSize: number; every: number; soft: number; rich: boolean }) {
  const sun = useRef<THREE.DirectionalLight>(null), hemi = useRef<THREE.HemisphereLight>(null), amb = useRef<THREE.AmbientLight>(null), stars = useRef<THREE.Points>(null), { scene, gl } = useThree(), target = useMemo(() => new THREE.Object3D(), []);
  const frame = useRef(0), dome = useMemo(() => skyMaterial(rich), [rich]); useEffect(() => () => dome.dispose(), [dome]);
  const starGeo = useMemo(() => { const n = 700, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = i * 2.399, y = 0.08 + ((i * 0.618) % 1) * 0.92, r = Math.sqrt(1 - y * y); p.set([Math.cos(a) * r * 88, y * 88, Math.sin(a) * r * 88], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return g; }, []);
  useEffect(() => { const pm = new THREE.PMREMGenerator(gl), room = rich ? cosyRoom() : new RoomEnvironment(), rt = pm.fromScene(room, rich ? 0.02 : 0.05); room.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat()) (m as THREE.Material).dispose(); } }); scene.environment = rt.texture; pm.dispose(); return () => { scene.environment = null; rt.dispose(); }; }, [gl, scene, rich]);
  useFrame(() => {
    const h = world.hour, day = h > 5.6 && h < 19.4, k = day ? (h - 5.6) / 13.8 : ((h + (h < 12 ? 24 : 0)) - 19.4) / 10.2, el = Math.sin(k * Math.PI), C = rich ? film : plain, U = skyUniforms;
    const dark = THREE.MathUtils.clamp(h < 12 ? (7 - h) / 1.6 : (h - 17.6) / 1.9, 0, 1); const awake = Object.values(world.humans).some((q) => q.state !== 'Sleep'); nightGlow.value += ((dark * (awake ? 1 : 0.16)) - nightGlow.value) * 0.03;
    at(C.sky, h, U.a.value); at(C.horizon, h, U.b.value); at(C.sun, h, U.sc.value); if (rich) at(film.middle, h, U.m.value); U.t.value = world.clock; U.dark.value = dark; if (scene.fog) (scene.fog as THREE.Fog).color.copy(U.b.value);
    const s = sun.current; if (s) {
      // The film sun stays lower, so its light reaches further across the floor.
      const x = Math.cos(k * Math.PI) * 15, y = rich ? (day ? 3.4 + el * 15.6 : 7 + el * 9) : 5 + el * 14, z = 13; s.position.set(x, y, z); s.color.copy(U.sc.value); s.shadow.radius = soft; s.shadow.autoUpdate = every < 2; if (frame.current++ % every === 0) s.shadow.needsUpdate = true;
      s.intensity = !day ? (rich ? 1.05 : 1.25) : rich ? Math.min(1, el * 5) * (7.6 - 3 * THREE.MathUtils.smoothstep(el, 0.3, 0.8)) : 1.1 + Math.pow(Math.max(0, el), 0.6) * 4.2; U.s.value.set(x, y * (day ? 0.85 : 1), z).normalize(); sunDirection.set(x + 0.3, y, z - 3).normalize();
    }
    if (rich) {
      // A warm sun against cool sky light, with a warm bounce from the ground. Low sun deepens the shade.
      const soften = day ? 0.72 + 0.28 * THREE.MathUtils.smoothstep(el, 0.25, 0.7) : 1;
      if (hemi.current) { at(film.fill, h, hemi.current.color); hemi.current.groundColor.set('#d8b592').lerp(tmp.set('#2b3260'), dark); hemi.current.intensity = (0.72 - dark * 0.34) * soften; } if (amb.current) { amb.current.color.set('#ffe9d2').lerp(tmp.set('#7f92d6'), dark); amb.current.intensity = 0.14 + dark * 0.05; }
      scene.environmentIntensity = (0.62 - dark * 0.5) * soften;
      // Rooms are bright and neutral by day. Low sun warms the whole window side.
      const low = day ? Math.max(0, 1 - el * 1.25) : 0; indoor.corner.set('#fbfaff').lerp(tmp.set('#fff0e2'), Math.min(1, low * 1.6)).lerp(tmp.set('#ffd3a4'), dark).multiplyScalar(day ? THREE.MathUtils.lerp(1.02 - low * 0.3, 1.08, dark) : 1.08); indoor.window.set('#ffffff').lerp(U.sc.value, low * 0.55).multiplyScalar(day ? THREE.MathUtils.lerp(2.05 - low * 0.35, 1.12, dark) : 1.12);
    } else {
      if (hemi.current) { hemi.current.color.copy(U.b.value).lerp(tmp.set('#fff6e8'), 0.55).lerp(tmp.set('#5f78c4'), dark * 0.85); hemi.current.groundColor.set('#c9a37c').lerp(tmp.set('#2b3260'), dark); hemi.current.intensity = 0.86 - dark * 0.42; } if (amb.current) { amb.current.color.set('#ffeeda').lerp(tmp.set('#7f92d6'), dark); amb.current.intensity = 0.3 - dark * 0.08; }
      scene.environmentIntensity = 0.44 - dark * 0.37;
    }
    if (stars.current) { (stars.current.material as THREE.PointsMaterial).opacity = dark * 0.9; stars.current.visible = dark > 0.05; }
  });
  return (<>
    <mesh material={dome} renderOrder={-10}><sphereGeometry args={[95, 32, 20]} /></mesh>
    <points ref={stars} geometry={starGeo}><pointsMaterial color="#ffffff" size={0.42} transparent opacity={0} fog={false} depthWrite={false} /></points>
    <hemisphereLight ref={hemi} /><ambientLight ref={amb} color="#ffeeda" /><primitive object={target} position={[-0.3, 0, 3]} />
    <directionalLight key={`${shadows}${shadowSize}`} ref={sun} target={target} castShadow={shadows} shadow-mapSize={[shadowSize, shadowSize]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-camera-left={-SUN.w / 2} shadow-camera-right={SUN.w / 2} shadow-camera-top={SUN.h / 2} shadow-camera-bottom={-SUN.h / 2} shadow-camera-near={SUN.near} shadow-camera-far={SUN.far} />
    <fog attach="fog" args={['#cdeaff', 34, 92]} />
  </>);
}

/** Lawn, fence, balcony rail and the valley beyond the hill. */
export function Outdoors({ world, grass, level }: { world: World; grass: number; level: number }) {
  const parts = useMemo(() => {
    const b = new FurnitureBuilder(), g = ROOM_BY_ID.garden, k = ROOM_BY_ID.balcony, W = '#f7f3e8';
    const pickets = (x0: number, z0: number, x1: number, z1: number): void => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 0.21), alongX = x0 !== x1; for (let i = 0; i <= n; i++) { const t = i / n; b.box(alongX ? 0.11 : 0.03, 1.05, alongX ? 0.03 : 0.11, x0 + (x1 - x0) * t, 0.54, z0 + (z1 - z0) * t, 'paint', W, { round: 0.012 }); } for (const y of [0.32, 0.82]) b.box(alongX ? l : 0.035, 0.07, alongX ? 0.035 : l, (x0 + x1) / 2, y, (z0 + z1) / 2, 'paint', W); };
    pickets(g.x0, g.z1, g.x1, g.z1); pickets(g.x0, g.z0, g.x0, g.z1); pickets(g.x1, g.z0, g.x1, g.z1); pickets(g.x0, g.z0, -8.07, g.z0);
    const rail = (x0: number, z0: number, x1: number, z1: number): void => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 0.13), ax = x0 !== x1; for (let i = 0; i <= n; i++) b.cyl(0.012, 0.012, 0.9, x0 + ((x1 - x0) * i) / n, 0.48, z0 + ((z1 - z0) * i) / n, 'metal', '#3b4a4d', { seg: 6 }); b.box(ax ? l + 0.06 : 0.06, 0.04, ax ? 0.06 : l + 0.06, (x0 + x1) / 2, 0.95, (z0 + z1) / 2, 'wood', '#b98352').box(ax ? l : 0.03, 0.03, ax ? 0.03 : l, (x0 + x1) / 2, 0.06, (z0 + z1) / 2, 'metal', '#3b4a4d'); };
    rail(k.x1, k.z0, k.x1, k.z1); rail(k.x0 + 0.1, k.z0, k.x1, k.z0); rail(k.x0 + 0.1, k.z1, k.x1, k.z1); b.box(3.1, 0.25, 5.6, 9.52, -0.135, 0.1, 'wood', '#94633f'); for (const [x, z] of [[10.8, -2.4], [10.8, 2.6], [10.8, 0.1]]) b.cyl(0.09, 0.09, 6, x, -3.2, z, 'wood', '#7b4f33');
    // Stepping stones and a small terrace by the living room
    for (let i = 0; i < 6; i++) b.cyl(0.3 - (i % 2) * 0.05, 0.31, 0.03, -3 + i * 0.85, 0.012, 7.5 + i * 0.62, 'paint', i % 2 ? '#c8c2b6' : '#d6d0c4', { seg: 14 });
    b.box(3.4, 0.02, 1.1, -3.4, 0.006, 6.62, 'wood', '#c6966a', { round: 0 }).box(1.4, 0.02, 0.9, 6.62, 0.006, 6.52, 'wood', '#c6966a', { round: 0 });
    // Village in the valley and hills on the horizon
    for (let i = 0; i < 30; i++) { const a = -1.35 + (i / 30) * 2.7, r = 26 + ((i * 37) % 30), x = 12 + Math.cos(a) * r, z = Math.sin(a) * r, h = 2 + ((i * 13) % 4) * 0.5; b.box(3.4, h, 3, x, -6.6 + h / 2, z, 'paint', ['#fff4e0', '#f5cdb4', '#cfe6dc', '#ffdf97', '#b9d3ea'][i % 5], { ry: i, round: 0 }).box(3.7, 0.14, 2.2, x + Math.sin(i) * 0.8, -6.4 + h + 0.35, z + Math.cos(i) * 0.8, 'paint', '#b5533c', { ry: i, rx: 0.5, round: 0 }).box(3.7, 0.14, 2.2, x - Math.sin(i) * 0.8, -6.4 + h + 0.35, z - Math.cos(i) * 0.8, 'paint', '#a0472f', { ry: i, rx: -0.5, round: 0 }); if (level) for (const u of [-0.8, 0.8]) for (const s of [1, -1]) b.box(0.5, 0.6, 0.04, x + Math.cos(i) * u + Math.sin(i) * 1.5 * s, -6.6 + h * 0.52, z - Math.sin(i) * u + Math.cos(i) * 1.5 * s, 'glow', '#ffd999', { ry: i, round: 0 }); }
    for (const t of FAR_TREES) { b.cyl(0.14, 0.2, t.h * 0.6, t.x, t.y + t.h * 0.3, t.z, 'wood', '#7a5a3e', { seg: 6 }); if (!level) b.ball(1.3, 1.25, 1.3, t.x, t.y + t.h * 0.85, t.z, 'leaf', ['#5fa653', '#4f9a58', '#6fb35c'][t.i % 3], { seg: 10 }); }
    if (!level) for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, r = 74; b.ball(20 + (i % 3) * 7, 9 + (i % 4) * 3.4, 15, Math.cos(a) * r, -7, Math.sin(a) * r, 'leaf', ['#8fbf86', '#7db07e', '#9cc78e'][i % 3], { seg: 14 }); }
    return mergeByMaterial([{ parts: b.parts }]);
  }, [level]);
  const lawn = useMemo(() => { const g = new THREE.PlaneGeometry(130, 130, 100, 100); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.max(0, x - 8.6), y = -0.012 - Math.min(6.6, d * d * 0.55) - (x < -11 || z < -9 || z > 17 ? 0.4 : 0); p.setY(i, y); uv.setXY(i, x / 2.4, z / 2.4); } g.computeVertexNormals();
    // Broad patches of younger and drier grass, matching the blades that grow there.
    const c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = level ? 0.5 + 0.28 * Math.sin(x * 1.25 + Math.sin(z * 1.9) * 1.3) + 0.22 * Math.sin(z * 1.7 - x * 0.6 + 2) : 0; c.set(level ? [0.86 + q * 0.3, 0.88 + q * 0.12, 0.82 + q * 0.06] : [1, 1, 1], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  }, [level]);
  useEffect(() => () => { lawn.dispose(); parts.forEach((g) => g.dispose()); }, [lawn, parts]);
  return (<group><mesh geometry={lawn} receiveShadow><meshStandardMaterial map={floorTexture('grass')} color={level ? '#7dc06a' : '#8cc067'} vertexColors roughness={1} /></mesh>{[...parts].map(([m, g]) => <mesh key={m} geometry={g} material={materials()[m]} castShadow receiveShadow />)}{level > 0 && <><Garden world={world} level={level} grass={grass} /><Pond world={world} mirror={level > 2} /><Horizon world={world} level={level} /></>}<Butterflies world={world} /></group>);
}
function Butterflies({ world }: { world: World }) {
  const refs = useRef<THREE.Group[]>([]), wing = useMemo(() => { const g = new THREE.CircleGeometry(0.045, 12); g.scale(1, 1.3, 1); g.translate(0.045, 0, 0); g.rotateX(-Math.PI / 2); return g; }, []);
  useFrame(() => world.butterflies.forEach((b, i) => { const g = refs.current[i]; if (!g) return; const dx = b.x - g.position.x, dz = b.z - g.position.z; if (Math.hypot(dx, dz) > 1e-4) g.rotation.y = Math.atan2(dx, dz); g.position.set(b.x, b.y, b.z); const f = Math.sin(world.clock * 17 + i * 2) * 0.95; g.children[0].rotation.z = f; g.children[1].rotation.z = Math.PI - f; g.visible = !world.isNight; }));
  return <>{world.butterflies.map((_, i) => <group key={i} ref={(g) => { if (g) refs.current[i] = g; }}>{[0, 1].map((k) => <mesh key={k} geometry={wing}><meshStandardMaterial color={['#ffb930', '#6db4dd', '#e88ab0'][i]} side={THREE.DoubleSide} roughness={0.7} /></mesh>)}<mesh rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.006, 0.05, 3, 6]} /><meshStandardMaterial color="#2b2b2b" /></mesh></group>)}</>;
}
