import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CATS } from '../config/cats';
import { CAT_IDS, HUMAN_IDS } from '../game/types';
import { cam } from '../game/input';
import type { World } from '../game/world';

/** A soft dark patch where a cat or a person touches the ground, so nobody seems to float in
 *  the shade. One small draw call, cheap enough for every device. */
export function ContactShadows({ world }: { world: World }) {
  const ref = useRef<THREE.InstancedMesh>(null), n = CAT_IDS.length + HUMAN_IDS.length * 2;
  const { geo, mat } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); geo.setAttribute('dark', new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.MultiplyBlending, premultipliedAlpha: true,
      vertexShader: 'attribute float dark; varying vec2 vU; varying float vD; void main(){ vU = uv * 2. - 1.; vD = dark; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 vU; varying float vD; void main(){ float d = 1. - smoothstep(.1, 1., length(vU)); gl_FragColor = vec4(mix(vec3(1.), vec3(.3, .25, .27), d * d * vD), 1.); }' });
    return { geo, mat };
  }, [n]);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    const m = ref.current; if (!m) return; const dark = geo.attributes.dark as THREE.InstancedBufferAttribute; let i = 0;
    const put = (x: number, y: number, z: number, yaw: number, w: number, l: number, k: number): void => { o.position.set(x, y + 0.004, z); o.rotation.y = yaw; o.scale.set(w, 1, l); o.updateMatrix(); m.setMatrixAt(i, o.matrix); dark.setX(i++, k); };
    for (const id of CAT_IDS) {
      const c = world.cats[id], s = CATS[id].scale, stage = cam.stage && world.player === id ? cam.stage : null, x = stage ? stage.x : c.pos.x, z = stage ? stage.z : c.pos.z, yaw = stage ? stage.yaw : c.yaw, sit = c.anim === 'sit' || c.anim === 'groom' || c.anim === 'loaf';
      put(x + Math.sin(yaw) * (sit ? -0.015 : 0) * s, stage ? 0 : c.pos.y, z + Math.cos(yaw) * (sit ? -0.015 : 0) * s, yaw, 0.36 * s, (sit ? 0.46 : 0.66) * s, stage || (c.arcs.length === 0 && c.grounded) ? 0.85 : 0);
    }
    for (const id of HUMAN_IDS) { const h = world.humans[id], on = !h.seat && !(cam.stage) ? 0.8 : 0; for (const k of [1, -1]) put(h.pos.x + Math.cos(h.yaw) * 0.085 * k, h.pos.y, h.pos.z - Math.sin(h.yaw) * 0.085 * k, h.yaw, 0.24, 0.4, on); }
    m.instanceMatrix.needsUpdate = true; dark.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, mat, n]} frustumCulled={false} renderOrder={1} />;
}
