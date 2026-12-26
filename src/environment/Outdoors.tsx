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

const lerpC = (stops: [number, string][], h: number, out: THREE.Color): THREE.Color => { for (let i = 0; i < stops.length - 1; i++) { const [a, ca] = stops[i], [b, cb] = stops[i + 1]; if (h >= a && h <= b) return out.set(ca).lerp(tmp.set(cb), (h - a) / (b - a)); } return out.set(stops[0][1]); };
const tmp = new THREE.Color(), sky = new THREE.Color(), hor = new THREE.Color(), sunC = new THREE.Color();
const SKY: [number, string][] = [[0, '#0b1433'], [5, '#141c44'], [6.4, '#7f8fc9'], [8, '#6db7e8'], [13, '#4ea6e6'], [17, '#69aee0'], [18.8, '#7a6fb8'], [20.2, '#1d2354'], [24, '#0b1433']];
const HORIZON: [number, string][] = [[0, '#1b2750'], [5, '#2f3566'], [6.4, '#ffb48a'], [8, '#d9efff'], [13, '#cdeaff'], [17, '#ffe7c2'], [18.7, '#ff9a6b'], [20.2, '#3b3f7a'], [24, '#1b2750']];
const SUN: [number, string][] = [[0, '#8fa8e8'], [5.5, '#8fa8e8'], [6.6, '#ffb27a'], [8.5, '#ffe6bf'], [13, '#fff4e2'], [17, '#ffd9a0'], [18.8, '#ff9a5c'], [20, '#8fa8e8'], [24, '#8fa8e8']];

/** Sun, moon, sky, stars and house lights, all driven by the in-game clock. */
export function Daylight({ world, shadows, shadowSize }: { world: World; shadows: boolean; shadowSize: number }) {
  const sun = useRef<THREE.DirectionalLight>(null), hemi = useRef<THREE.HemisphereLight>(null), amb = useRef<THREE.AmbientLight>(null), stars = useRef<THREE.Points>(null), { scene, gl } = useThree(), target = useMemo(() => new THREE.Object3D(), []);
  const dome = useMemo(() => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, s: { value: new THREE.Vector3() }, sc: { value: new THREE.Color() } }, vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec3 v; uniform vec3 a,b,s,sc; void main(){ float h = clamp(v.y,0.,1.); vec3 c = mix(b,a,pow(h,.55)); float d = max(dot(normalize(v),normalize(s)),0.); c += sc*(pow(d,900.)*3. + pow(d,9.)*.18); gl_FragColor = vec4(c,1.); #include <colorspace_fragment>\n }'.replace('#include', '\n#include') }), []);
  const starGeo = useMemo(() => { const n = 700, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = i * 2.399, y = 0.08 + ((i * 0.618) % 1) * 0.92, r = Math.sqrt(1 - y * y); p.set([Math.cos(a) * r * 88, y * 88, Math.sin(a) * r * 88], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return g; }, []);
  useEffect(() => { const pm = new THREE.PMREMGenerator(gl), rt = pm.fromScene(new RoomEnvironment(), 0.05); scene.environment = rt.texture; pm.dispose(); return () => { scene.environment = null; rt.dispose(); }; }, [gl, scene]);
  useFrame(() => {
    const h = world.hour, day = h > 5.6 && h < 19.4, k = day ? (h - 5.6) / 13.8 : ((h + (h < 12 ? 24 : 0)) - 19.4) / 10.2, el = Math.sin(k * Math.PI);
    const dark = THREE.MathUtils.clamp(h < 12 ? (7 - h) / 1.6 : (h - 17.6) / 1.9, 0, 1); const awake = Object.values(world.humans).some((q) => q.state !== 'Sleep'); nightGlow.value += ((dark * (awake ? 1 : 0.16)) - nightGlow.value) * 0.03;
    lerpC(SKY, h, sky); lerpC(HORIZON, h, hor); lerpC(SUN, h, sunC); dome.uniforms.a.value.copy(sky); dome.uniforms.b.value.copy(hor); dome.uniforms.sc.value.copy(sunC); if (scene.fog) (scene.fog as THREE.Fog).color.copy(hor);
    const s = sun.current; if (s) { const x = Math.cos(k * Math.PI) * 15, y = 5 + el * 14, z = 13; s.position.set(x, y, z); s.color.copy(sunC); s.intensity = day ? 1.1 + Math.pow(Math.max(0, el), 0.6) * 4.2 : 1.25; dome.uniforms.s.value.set(x, y * (day ? 0.85 : 1), z).normalize(); }
    if (hemi.current) { hemi.current.color.copy(hor).lerp(tmp.set('#fff6e8'), 0.55).lerp(tmp.set('#5f78c4'), dark * 0.85); hemi.current.groundColor.set('#c9a37c').lerp(tmp.set('#2b3260'), dark); hemi.current.intensity = 0.86 - dark * 0.42; } if (amb.current) { amb.current.color.set('#ffeeda').lerp(tmp.set('#7f92d6'), dark); amb.current.intensity = 0.3 - dark * 0.08; } scene.environmentIntensity = 0.44 - dark * 0.37;
    if (stars.current) { (stars.current.material as THREE.PointsMaterial).opacity = dark * 0.9; stars.current.visible = dark > 0.05; }
  });
  return (<>
    <mesh material={dome} renderOrder={-10}><sphereGeometry args={[95, 32, 20]} /></mesh>
    <points ref={stars} geometry={starGeo}><pointsMaterial color="#ffffff" size={0.42} transparent opacity={0} fog={false} depthWrite={false} /></points>
    <hemisphereLight ref={hemi} /><ambientLight ref={amb} color="#ffeeda" /><primitive object={target} position={[-0.3, 0, 3]} />
    <directionalLight key={`${shadows}${shadowSize}`} ref={sun} target={target} castShadow={shadows} shadow-mapSize={[shadowSize, shadowSize]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={13} shadow-camera-bottom={-13} shadow-camera-near={0.5} shadow-camera-far={52} />
    <fog attach="fog" args={['#cdeaff', 34, 92]} />
  </>);
}

/** Lawn, fence, balcony rail and the valley beyond the hill. */
export function Outdoors({ world, grass }: { world: World; grass: number }) {
  const parts = useMemo(() => {
    const b = new FurnitureBuilder(), g = ROOM_BY_ID.garden, k = ROOM_BY_ID.balcony, W = '#f7f3e8';
    const pickets = (x0: number, z0: number, x1: number, z1: number): void => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 0.21), alongX = x0 !== x1; for (let i = 0; i <= n; i++) { const t = i / n; b.box(alongX ? 0.11 : 0.03, 1.05, alongX ? 0.03 : 0.11, x0 + (x1 - x0) * t, 0.54, z0 + (z1 - z0) * t, 'paint', W, { round: 0.012 }); } for (const y of [0.32, 0.82]) b.box(alongX ? l : 0.035, 0.07, alongX ? 0.035 : l, (x0 + x1) / 2, y, (z0 + z1) / 2, 'paint', W); };
    pickets(g.x0, g.z1, g.x1, g.z1); pickets(g.x0, g.z0, g.x0, g.z1); pickets(g.x1, g.z0, g.x1, g.z1); pickets(g.x0, g.z0, -8.07, g.z0);
    const rail = (x0: number, z0: number, x1: number, z1: number): void => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 0.13), ax = x0 !== x1; for (let i = 0; i <= n; i++) b.cyl(0.012, 0.012, 0.9, x0 + ((x1 - x0) * i) / n, 0.48, z0 + ((z1 - z0) * i) / n, 'metal', '#3b4a4d', { seg: 6 }); b.box(ax ? l + 0.06 : 0.06, 0.04, ax ? 0.06 : l + 0.06, (x0 + x1) / 2, 0.95, (z0 + z1) / 2, 'wood', '#b98352').box(ax ? l : 0.03, 0.03, ax ? 0.03 : l, (x0 + x1) / 2, 0.06, (z0 + z1) / 2, 'metal', '#3b4a4d'); };
    rail(k.x1, k.z0, k.x1, k.z1); rail(k.x0 + 0.1, k.z0, k.x1, k.z0); rail(k.x0 + 0.1, k.z1, k.x1, k.z1); b.box(3.1, 0.25, 5.6, 9.52, -0.135, 0.1, 'wood', '#94633f'); for (const [x, z] of [[10.8, -2.4], [10.8, 2.6], [10.8, 0.1]]) b.cyl(0.09, 0.09, 6, x, -3.2, z, 'wood', '#7b4f33');
    // Stepping stones and a small terrace by the living room
    for (let i = 0; i < 6; i++) b.cyl(0.3 - (i % 2) * 0.05, 0.31, 0.03, -3 + i * 0.85, 0.012, 7.5 + i * 0.62, 'ceramic', i % 2 ? '#c8c2b6' : '#d6d0c4', { seg: 14 });
    b.box(3.4, 0.02, 1.1, -3.4, 0.006, 6.62, 'wood', '#c6966a', { round: 0 }).box(1.4, 0.02, 0.9, 6.62, 0.006, 6.52, 'wood', '#c6966a', { round: 0 });
    // Village in the valley and hills on the horizon
    for (let i = 0; i < 30; i++) { const a = -1.35 + (i / 30) * 2.7, r = 26 + ((i * 37) % 30), x = 12 + Math.cos(a) * r, z = Math.sin(a) * r, h = 2 + ((i * 13) % 4) * 0.5; b.box(3.4, h, 3, x, -6.6 + h / 2, z, 'paint', ['#fff4e0', '#f5cdb4', '#cfe6dc', '#ffdf97', '#b9d3ea'][i % 5], { ry: i, round: 0 }).box(3.7, 0.14, 2.2, x + Math.sin(i) * 0.8, -6.4 + h + 0.35, z + Math.cos(i) * 0.8, 'paint', '#b5533c', { ry: i, rx: 0.5, round: 0 }).box(3.7, 0.14, 2.2, x - Math.sin(i) * 0.8, -6.4 + h + 0.35, z - Math.cos(i) * 0.8, 'paint', '#a0472f', { ry: i, rx: -0.5, round: 0 }); }
    for (let i = 0; i < 46; i++) { const a = i * 2.399, r = 21 + ((i * 29) % 36), x = Math.cos(a) * r, z = Math.sin(a) * r; if (x < 9 && Math.abs(z) < 19 && x > -13) continue; const y = x > 9 ? -6.6 : -0.4, h = 2.6 + ((i * 7) % 5) * 0.5; b.cyl(0.14, 0.2, h * 0.6, x, y + h * 0.3, z, 'wood', '#7a5a3e', { seg: 6 }).ball(1.3, 1.25, 1.3, x, y + h * 0.85, z, 'leaf', ['#5fa653', '#4f9a58', '#6fb35c'][i % 3], { seg: 10 }); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, r = 74; b.ball(20 + (i % 3) * 7, 9 + (i % 4) * 3.4, 15, Math.cos(a) * r, -7, Math.sin(a) * r, 'leaf', ['#8fbf86', '#7db07e', '#9cc78e'][i % 3], { seg: 14 }); }
    return mergeByMaterial([{ parts: b.parts }]);
  }, []);
  const lawn = useMemo(() => { const g = new THREE.PlaneGeometry(130, 130, 100, 100); g.rotateX(-Math.PI / 2); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.max(0, x - 8.6), y = -0.012 - Math.min(6.6, d * d * 0.55) - (x < -11 || z < -9 || z > 17 ? 0.4 : 0); p.setY(i, y); uv.setXY(i, x / 2.4, z / 2.4); } g.computeVertexNormals(); return g; }, []);
  const blades = useRef<THREE.InstancedMesh>(null), wind = useMemo(() => ({ value: 0 }), []);
  const mat = useMemo(() => { const m = new THREE.MeshStandardMaterial({ color: '#8cc75f', roughness: 0.9, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { s.uniforms.uT = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph = instanceMatrix[3][0]*1.7 + instanceMatrix[3][2]*1.3; transformed.x += sin(uT*1.8+ph)*0.03*position.y*12.;'); }; return m; }, [wind]);
  // Grass grows in tufts of different sizes, thick in places and thin in others.
  useEffect(() => {
    const m = blades.current; if (!m) return; const o = new THREE.Object3D(), c = new THREE.Color(); let seed = 7, n = 0; const r = (): number => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const tufts = Array.from({ length: Math.ceil(grass / 13) }, () => ({ x: -8.9 + r() * 16.8, z: 6.1 + r() * 8.8, size: 0.12 + r() * r() * 0.5, tall: 0.6 + r() * 0.9, hue: 0.235 + r() * 0.065, light: 0.36 + r() * 0.14 }));
    for (let k = 0; n < grass && k < grass * 4; k++) {
      const t = tufts[Math.floor(r() * tufts.length)], loose = r() < 0.18, a = r() * 6.283, d = Math.sqrt(-2 * Math.log(1 - r() * 0.98)) * t.size * 0.55, x = loose ? -8.9 + r() * 16.8 : t.x + Math.cos(a) * d, z = loose ? 6.1 + r() * 8.8 : t.z + Math.sin(a) * d;
      if (x < -8.92 || x > 7.92 || z < 6.08 || z > 14.92 || Math.hypot(x - 2.3, z - 10.6) < 1.3 || (z < 7.3 && x > -5.2 && x < -1.6)) continue;
      const near = Math.max(0.45, 1 - d / (t.size * 1.6)), s = (loose ? 0.6 : 0.75 + near * 0.35) * (0.85 + r() * 0.3); o.position.set(x, -0.01, z); o.rotation.set((r() - 0.5) * 0.5, r() * 6.283, (r() - 0.5) * 0.5); o.scale.set(s, s * (loose ? 0.6 : t.tall * near) * (0.7 + r() * 0.6), s); o.updateMatrix(); m.setMatrixAt(n, o.matrix); m.setColorAt(n, c.setHSL(t.hue, 0.46, t.light + r() * 0.09)); n++;
    }
    m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [grass]);
  const blade = useMemo(() => { const g = new THREE.BufferGeometry(), v: number[] = []; for (let k = 0; k < 5; k++) { const a = k * 2.4, q = 0.008 + (k % 3) * 0.012, x = Math.cos(a) * q, z = Math.sin(a) * q, w = 0.0048, px = -Math.sin(a) * w, pz = Math.cos(a) * w, h = 0.055 + ((k * 7) % 5) * 0.012, l = 0.012 + (k % 2) * 0.014; v.push(x - px, 0, z - pz, x + px, 0, z + pz, x + Math.cos(a) * l, h, z + Math.sin(a) * l); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(v.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); return g; }, []);
  useFrame(() => { wind.value = world.clock; });
  return (<group><mesh geometry={lawn} receiveShadow><meshStandardMaterial map={floorTexture('grass')} color="#8cc067" roughness={1} /></mesh>{[...parts].map(([m, g]) => <mesh key={m} geometry={g} material={materials()[m]} castShadow receiveShadow />)}{grass > 0 && <instancedMesh key={grass} ref={blades} args={[blade, mat, grass]} receiveShadow frustumCulled={false} />}<Butterflies world={world} /></group>);
}
function Butterflies({ world }: { world: World }) {
  const refs = useRef<THREE.Group[]>([]), wing = useMemo(() => { const g = new THREE.CircleGeometry(0.045, 12); g.scale(1, 1.3, 1); g.translate(0.045, 0, 0); g.rotateX(-Math.PI / 2); return g; }, []);
  useFrame(() => world.butterflies.forEach((b, i) => { const g = refs.current[i]; if (!g) return; const dx = b.x - g.position.x, dz = b.z - g.position.z; if (Math.hypot(dx, dz) > 1e-4) g.rotation.y = Math.atan2(dx, dz); g.position.set(b.x, b.y, b.z); const f = Math.sin(world.clock * 17 + i * 2) * 0.95; g.children[0].rotation.z = f; g.children[1].rotation.z = Math.PI - f; g.visible = !world.isNight; }));
  return <>{world.butterflies.map((_, i) => <group key={i} ref={(g) => { if (g) refs.current[i] = g; }}>{[0, 1].map((k) => <mesh key={k} geometry={wing}><meshStandardMaterial color={['#ffb930', '#6db4dd', '#e88ab0'][i]} side={THREE.DoubleSide} roughness={0.7} /></mesh>)}<mesh rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.006, 0.05, 3, 6]} /><meshStandardMaterial color="#2b2b2b" /></mesh></group>)}</>;
}
