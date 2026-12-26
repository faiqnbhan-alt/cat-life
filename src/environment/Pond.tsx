import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { CAT_IDS } from '../game/types';
import { inSight } from '../game/sight';
import type { World } from '../game/world';
import { seeThroughOff } from './seeThrough';
import { skyUniforms } from './sky';

const X = 2.3, Z = 10.6, R = 1.02, RINGS = 6;
/** Where each ripple started, when, and how strong it is. */
const rings = { value: Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, -99, 0)) };
const vertexShader = /* glsl */`varying vec3 vW;
  #ifdef PLANAR
    uniform mat4 textureMatrix; varying vec4 vR;
  #endif
  void main(){ vW = (modelMatrix * vec4(position, 1.)).xyz;
  #ifdef PLANAR
    vR = textureMatrix * vec4(position, 1.);
  #endif
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const fragmentShader = /* glsl */`varying vec3 vW; uniform vec3 a, m, b, s, sc; uniform float t, dark; uniform vec4 uRings[${RINGS}];
  #ifdef PLANAR
    uniform sampler2D tDiffuse; uniform vec3 color; varying vec4 vR;
  #endif
  vec2 wave(vec2 p, vec2 d, float k, float w, float h) { return d * cos(dot(p, d) * k + t * w) * h; }
  void main(){
    vec2 p = vW.xz, c = p - vec2(${X}, ${Z}); float r = length(c);
    vec2 g = wave(p, vec2(.8,.6), 9., 1.1, .020) + wave(p, vec2(-.5,.86), 14., 1.5, .017) + wave(p, vec2(.95,-.3), 23., 2.1, .012) + wave(p, vec2(-.2,-.98), 37., 2.9, .008) + wave(p, vec2(-.9,.43), 61., 3.7, .005);
    for (int i = 0; i < ${RINGS}; i ++) { float age = t - uRings[i].z; if (age < 0. || age > 3.2) continue; vec2 d = p - uRings[i].xy; float l = length(d) + 1e-4; g += d / l * cos((l - age * .3) * 62.) * exp(-age * 1.25) * exp(-pow((l - age * .3) * 9., 2.)) * uRings[i].w * .3; }
    vec3 n = normalize(vec3(-g.x, 1., -g.y)), v = normalize(cameraPosition - vW), q = reflect(-v, n), sun = normalize(s); float h = max(q.y, 0.), f = .06 + .94 * pow(clamp(1. - dot(n, v), 0., 1.), 4.5), day = 1. - dark * .86;
    vec3 sky = mix(b, m, smoothstep(0., .22, h)); sky = mix(sky, a, smoothstep(.12, .75, h));
    #ifdef PLANAR
      sky = texture2D(tDiffuse, vR.xy / vR.w + n.xz * .22).rgb;
    #endif
    // Shallow and sandy by the stones, deep green in the middle, with light dancing on the bottom.
    vec2 bed = p - v.xz * .14 / max(v.y, .25) + g * 1.5; float net = pow(max(0., 1. - abs(sin(bed.x * 9. + sin(bed.y * 7. + t * .7) * 1.4) * sin(bed.y * 10. + sin(bed.x * 6. - t * .6) * 1.4))), 5.);
    vec3 deep = vec3(.018, .13, .13), sand = vec3(.27, .34, .2), body = mix(sand, deep, smoothstep(1.0, .45, r)) * (1. + net * .8 * (1. - dark)) * mix(vec3(1.), sc, .4) * day;
    vec3 col = mix(body, sky, f) + sc * pow(max(dot(q, sun), 0.), 420.) * 5. * (1. - dark * .75);
    gl_FragColor = vec4(col, smoothstep(1.02, .84, r) * .96);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
/** The fish pond above Low. On Ultra it mirrors the garden; otherwise it mirrors only the sky. */
export function Pond({ world, mirror }: { world: World; mirror: boolean }) {
  const next = useRef(0), k = useRef(0), pond = useMemo(() => {
    const geo = new THREE.CircleGeometry(R, 48), uniforms = { ...skyUniforms, uRings: rings }; let mesh: THREE.Mesh;
    if (mirror) {
      const q = new Reflector(geo, { textureWidth: 640, textureHeight: 640, multisample: 0, clipBias: 0.002, shader: { name: 'Pond', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } }, vertexShader, fragmentShader } }), mat = q.material as THREE.ShaderMaterial, draw = q.onBeforeRender.bind(q);
      Object.assign(mat.uniforms, uniforms); mat.defines = { PLANAR: '' };
      // The second picture is only taken when the water is close enough to see something in it.
      q.onBeforeRender = (...a) => { const c = a[2].matrixWorld.elements; if (Math.hypot(c[12] - X, c[14] - Z) < 13 && inSight(X, 0, Z, R)) seeThroughOff(() => draw(...a)); }; mesh = q;
    } else mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader }));
    const mat = mesh.material as THREE.ShaderMaterial; mat.transparent = true; mat.depthWrite = false; mesh.rotation.x = -Math.PI / 2; mesh.position.set(X, 0.03, Z); mesh.updateMatrixWorld(true); return mesh;
  }, [mirror]);
  useEffect(() => () => { pond.geometry.dispose(); if (pond instanceof Reflector) pond.dispose(); else (pond.material as THREE.Material).dispose(); }, [pond]);
  // A cat drinking makes rings, and so does a fish now and then.
  useFrame(() => {
    const now = world.clock; if (now < next.current && next.current - now < 9) return; const ring = (x: number, z: number, w: number): void => { rings.value[k.current++ % RINGS].set(x, z, now, w); };
    for (const id of CAT_IDS) { const c = world.cats[id], x = c.pos.x + Math.sin(c.yaw) * 0.42 * 1.05, z = c.pos.z + Math.cos(c.yaw) * 0.42 * 1.05; if (c.anim === 'drink' && Math.hypot(x - X, z - Z) < 1.05) { ring(x, z, 1); next.current = now + 0.55; return; } }
    if (Math.sin(now * 12.9) > 0.6) ring(X + Math.sin(now * 7.1) * 0.55, Z + Math.cos(now * 5.3) * 0.55, 0.5); next.current = now + 1.3;
  });
  return <primitive object={pond} />;
}
