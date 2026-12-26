import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { World } from '../game/world';
import { WALLS } from './layout';
import { roomBox } from './lighting';
import { skyUniforms, sunDirection } from './sky';

/** Beams of sun through the windows, with a little dust. No screen effect: each window has a
 *  slanted box that follows the sun, and the shader adds up the light inside it. */
interface Beam { o: THREE.Vector3; u: THREE.Vector3; v: THREE.Vector3; n: THREE.Vector3; room: { x0: number; x1: number; z0: number; z1: number }; panes: number }
function windows(): Beam[] {
  const out: Beam[] = [], add = (axis: 'x' | 'z', at: number, from: number, to: number, y0: number, y1: number, room: string, panes: number, inset = 0): void => {
    const w = to - from - inset * 2, a = from + inset; out.push({ o: axis === 'x' ? new THREE.Vector3(a, y0, at) : new THREE.Vector3(at, y0, a), u: axis === 'x' ? new THREE.Vector3(w, 0, 0) : new THREE.Vector3(0, 0, w), v: new THREE.Vector3(0, y1 - y0, 0), n: axis === 'x' ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(at > 0 ? -1 : 1, 0, 0), room: roomBox(room), panes });
  };
  const open = (axis: 'x' | 'z', at: number, i: number): { from: number; to: number; y0: number; y1: number } => WALLS.filter((w) => w.axis === axis && w.at === at)[0].open[i];
  const south = [0, 1, 2].map((i) => open('x', 6, i)), west = open('z', -8, 1), east = open('z', 8, 2);
  add('x', 6, south[0].from, south[0].to, south[0].y0, south[0].y1, 'living', 2, 0.34); add('x', 6, south[1].from, south[1].to, south[1].y0, south[1].y1, 'living', 2, 0.32); add('x', 6, south[2].from, south[2].to, south[2].y0, south[2].y1, 'bedroom1', 2, 0.3);
  add('z', -8, west.from, west.to, west.y0, west.y1, 'living', 2); add('z', 8, east.from, east.to, east.y0, east.y1, 'feeding', 2);
  return out;
}
const SPACE = /* glsl */`uniform vec3 uO, uU, uV, uN, uD;
  /** Where a point sits in the beam: across the window, up the window, and metres along the light. */
  vec3 inBeam(vec3 p) { vec3 r = p - uO; float t = dot(r, uN) / dot(uD, uN); r -= uD * t; return vec3(dot(r, uU) / dot(uU, uU), dot(r, uV) / dot(uV, uV), t); }`;
const strength = { value: 0 }, colour = { value: new THREE.Color() }, clock = { value: 0 };

function beamMaterial(b: Beam, dir: THREE.Vector3, steps: number, inside: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: !inside, side: inside ? THREE.BackSide : THREE.FrontSide, blending: THREE.AdditiveBlending, fog: false, defines: { STEPS: steps, PANES: b.panes.toFixed(1) },
    uniforms: { uO: { value: b.o }, uU: { value: b.u }, uV: { value: b.v }, uN: { value: b.n }, uD: { value: dir }, uRoom: { value: new THREE.Vector4(b.room.x0, b.room.x1, b.room.z0, b.room.z1) }, uK: strength, uC: colour, uT: clock },
    vertexShader: `${SPACE} varying vec3 vP; void main(){ vec3 p = uO + uU*position.x + uV*position.y; p += uD * position.z * (max(p.y, 0.02) / -uD.y); vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: /* glsl */`${SPACE} varying vec3 vP; uniform vec4 uRoom; uniform float uK, uT; uniform vec3 uC;
      float h31(vec3 p){ p = fract(p*.1031); p += dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        vec3 ray = normalize(vP - cameraPosition), a = inBeam(cameraPosition), d = inBeam(cameraPosition + ray) - a;
        // The part of the line of sight that lies inside the beam, above the floor and in the room.
        float t0 = 0., t1 = 14.; vec3 lo = vec3(0., 0., 0.), hi = vec3(1., 1., 40.);
        vec3 q0 = (lo - a) / d, q1 = (hi - a) / d, mn = min(q0, q1), mx = max(q0, q1); t0 = max(t0, max(mn.x, max(mn.y, mn.z))); t1 = min(t1, min(mx.x, min(mx.y, mx.z)));
        if (ray.y < 0.) t1 = min(t1, -cameraPosition.y / ray.y);
        vec2 r0 = (uRoom.xz - cameraPosition.xz) / ray.xz, r1 = (uRoom.yw - cameraPosition.xz) / ray.xz, rn = min(r0, r1), rx = max(r0, r1); t0 = max(t0, max(rn.x, rn.y)); t1 = min(t1, min(rx.x, rx.y));
        if (t1 <= t0) discard;
        float dt = (t1 - t0) / float(STEPS), sum = 0., jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        for (int i = 0; i < STEPS; i++) {
          float t = t0 + (float(i) + jit) * dt; vec3 q = a + d * t; float w = .2 + min(q.z * .05, .2);
          float e = smoothstep(0., w, q.x) * smoothstep(0., w, 1. - q.x) * smoothstep(0., w, q.y) * smoothstep(0., w, 1. - q.y);
          float bar = mix(.45, 1., smoothstep(0., .05 + q.z * .03, abs(fract(q.x * PANES + .5) - .5)));
          float n = 1.;
          #if STEPS > 8
            vec3 p = cameraPosition + ray * t; n = .55 + .9 * n3(p * 2.1 + vec3(uT * .05, -uT * .03, uT * .04)) * n3(p * 5.3 - uT * .06) * 1.6;
          #endif
          sum += e * bar * n * exp(-q.z * .16);
        }
        float toward = .55 + .9 * pow(max(dot(ray, -uD), 0.), 3.);
        gl_FragColor = vec4(uC * uK * toward * (1. - exp(-sum * dt * .55)), 1.);
      }`,
  });
}
function moteMaterial(b: Beam, dir: THREE.Vector3): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uO: { value: b.o }, uU: { value: b.u }, uV: { value: b.v }, uN: { value: b.n }, uD: { value: dir }, uRoom: { value: new THREE.Vector4(b.room.x0, b.room.x1, b.room.z0, b.room.z1) }, uK: strength, uC: colour, uT: clock, uH: { value: 1000 } },
    vertexShader: /* glsl */`uniform vec3 uO, uU, uV, uN, uD; uniform vec4 uRoom; uniform float uT, uH; attribute float seed; varying float vA;
      void main(){
        // Dust hangs in the air and drifts. It only shows while it is in the light.
        vec3 q = position; q.x = fract(q.x + uT * (.004 + .006 * seed)); q.y = fract(q.y - uT * .005 + sin(uT * .2 + seed * 40.) * .02); float reach = min((uO.y + uV.y * q.y) / -uD.y, 5.);
        vec3 p = uO + uU * q.x + uV * q.y + uD * q.z * reach; p.x += sin(uT * .3 + seed * 60.) * .05; p.y += sin(uT * .23 + seed * 90.) * .04;
        vec2 e = smoothstep(vec2(0.), vec2(.16), q.xy) * smoothstep(vec2(0.), vec2(.16), 1. - q.xy);
        vA = e.x * e.y * (.45 + .55 * sin(uT * (.7 + seed) + seed * 80.)) * step(uRoom.x, p.x) * step(p.x, uRoom.y) * step(uRoom.z, p.z);
        vec4 m = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp((.0055 + .005 * seed) * uH / -m.z, 1.2, 9.); vA *= smoothstep(.25, .7, -m.z);
      }`,
    fragmentShader: 'uniform vec3 uC; uniform float uK; varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(uC * min(3.2, uK * 6.) * vA * smoothstep(1., .1, d), 1.); }',
  });
}

export function SunShafts({ world, steps, motes }: { world: World; steps: number; motes: number }) {
  const dir = useMemo(() => new THREE.Vector3(0, -1, -0.5), []), group = useRef<THREE.Group>(null);
  const beams = useMemo(() => {
    const cube = new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5); let s = 77; const r = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    return windows().map((b) => {
      const n = Math.round(motes * b.u.length() * 0.7), p = new Float32Array(n * 3), k = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([r(), r(), 0.05 + r() * 0.95], i * 3); k[i] = r(); }
      const dust = new THREE.BufferGeometry(); dust.setAttribute('position', new THREE.BufferAttribute(p, 3)); dust.setAttribute('seed', new THREE.BufferAttribute(k, 1));
      const box = new THREE.Mesh(cube, beamMaterial(b, dir, steps, false)), near = new THREE.Mesh(cube, beamMaterial(b, dir, steps, true)), specks = new THREE.Points(dust, moteMaterial(b, dir)); box.renderOrder = near.renderOrder = 6; specks.renderOrder = 7;
      for (const o of [box, near, specks]) { o.frustumCulled = false; o.matrixAutoUpdate = false; } return { b, box, near, specks };
    });
  }, [dir, steps, motes]);
  useEffect(() => () => { for (const q of beams) { for (const o of [q.box, q.near, q.specks]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } } }, [beams]);
  const mid = useMemo(() => new THREE.Vector3(), []), rel = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size, gl }) => {
    const h = world.hour; clock.value = world.clock; dir.copy(sunDirection).negate(); colour.value.copy(skyUniforms.sc.value);
    // Strongest while the sun is low, faint at noon, and a breath of moonlight at night.
    const low = Math.max(Math.exp(-((h - 7.9) ** 2) / 2.4), Math.exp(-((h - 17.6) ** 2) / 2.2)), day = h > 5.9 && h < 19.2; strength.value = day ? (0.2 + low * 1.5) * Math.min(1, (h - 5.9) * 1.6, (19.2 - h) * 2.2) : 0.03;
    const out = camera.position.z > 6.05 || Math.abs(camera.position.x) > 8.05;
    for (const { b, box, near, specks } of beams) {
      const lit = dir.dot(b.n) > 0.12, far = mid.copy(b.o).addScaledVector(b.u, 0.5).distanceTo(camera.position) > 13, on = lit && !far && !out;
      // From inside a beam its near side is behind the camera, so draw the far side instead.
      let within = false; if (on) { rel.copy(camera.position).sub(b.o); const t = rel.dot(b.n) / dir.dot(b.n); rel.addScaledVector(dir, -t); const u = rel.dot(b.u) / b.u.lengthSq(), v = rel.dot(b.v) / b.v.lengthSq(); within = t > -0.1 && u > -0.06 && u < 1.06 && v > -0.08 && v < 1.08; }
      box.visible = on && !within; near.visible = on && within; specks.visible = on && motes > 0; (specks.material as THREE.ShaderMaterial).uniforms.uH.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360));
    }
  });
  return <group ref={group}>{beams.map((q, i) => <group key={i}><primitive object={q.box} /><primitive object={q.near} /><primitive object={q.specks} /></group>)}</group>;
}
