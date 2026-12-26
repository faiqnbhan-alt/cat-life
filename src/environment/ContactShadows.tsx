import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CATS } from '../config/cats';
import { CAT_IDS, HUMAN_IDS } from '../game/types';
import { cam } from '../game/input';
import type { World } from '../game/world';

const N = CAT_IDS.length + HUMAN_IDS.length * 2;
/** Where each patch is and how it is turned, then its width, length and darkness. These are
 *  plain shader values: rewriting a small buffer every frame made the whole picture wait. */
function patches(): { geo: THREE.BufferGeometry; mat: THREE.ShaderMaterial; at: THREE.Vector4[]; size: THREE.Vector3[] } {
  const p = new Float32Array(N * 12), ix: number[] = [], at = Array.from({ length: N }, () => new THREE.Vector4()), size = Array.from({ length: N }, () => new THREE.Vector3());
  for (let i = 0; i < N; i++) { [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, z], k) => p.set([x, i, z], (i * 4 + k) * 3)); ix.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setIndex(ix);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.MultiplyBlending, premultipliedAlpha: true, uniforms: { uAt: { value: at }, uSize: { value: size } },
    vertexShader: `uniform vec4 uAt[${N}]; uniform vec3 uSize[${N}]; varying vec3 v;
      void main(){ int i = int(position.y + .5); vec4 a = uAt[i]; vec3 s = uSize[i]; vec2 q = position.xz * s.xy * .5; float c = cos(a.w), n = sin(a.w); v = vec3(position.xz, s.z);
        gl_Position = s.z > 0. ? projectionMatrix * viewMatrix * vec4(a.x + q.x * c + q.y * n, a.y, a.z - q.x * n + q.y * c, 1.) : vec4(2., 2., 2., 1.); }`,
    fragmentShader: 'varying vec3 v; void main(){ float d = 1. - smoothstep(.1, 1., length(v.xy)); gl_FragColor = vec4(mix(vec3(1.), vec3(.3, .25, .27), d * d * v.z), 1.); }' });
  return { geo, mat, at, size };
}

/** A soft dark patch where a cat or a person touches the ground, so nobody seems to float in
 *  the shade. One small draw call, cheap enough for every device. */
export function ContactShadows({ world }: { world: World }) {
  const { geo, mat, at, size } = useMemo(patches, []);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  useFrame(() => {
    let i = 0; const put = (x: number, y: number, z: number, yaw: number, w: number, l: number, k: number): void => { at[i].set(x, y + 0.004, z, yaw); size[i++].set(w, l, k); };
    for (const id of CAT_IDS) {
      const c = world.cats[id], s = CATS[id].scale, stage = cam.stage && world.player === id ? cam.stage : null, x = stage ? stage.x : c.pos.x, z = stage ? stage.z : c.pos.z, yaw = stage ? stage.yaw : c.yaw, sit = c.anim === 'sit' || c.anim === 'groom' || c.anim === 'loaf';
      put(x - (sit ? Math.sin(yaw) * 0.015 * s : 0), stage ? 0 : c.pos.y, z - (sit ? Math.cos(yaw) * 0.015 * s : 0), yaw, 0.36 * s, (sit ? 0.46 : 0.66) * s, stage || (c.arcs.length === 0 && c.grounded) ? 0.85 : 0);
    }
    for (const id of HUMAN_IDS) { const h = world.humans[id], on = !h.seat && !cam.stage ? 0.8 : 0; for (const k of [1, -1]) put(h.pos.x + Math.cos(h.yaw) * 0.085 * k, h.pos.y, h.pos.z - Math.sin(h.yaw) * 0.085 * k, h.yaw, 0.24, 0.4, on); }
  });
  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={1} />;
}
