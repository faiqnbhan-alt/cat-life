import * as THREE from 'three';

/** Shell fur: the body is drawn many times, each layer a little further out with fewer
 *  strands. One draw call per cat. */
export function furGeometry(base: THREE.BufferGeometry, shells: number): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index;
  for (const k of Object.keys(base.attributes)) g.setAttribute(k, base.attributes[k]);
  furDetail(g, shells); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.25, 0), 1.2); return g;
}
const layers = new Map<number, THREE.InstancedBufferAttribute>();
/** Fewer layers for a cat further away. They still reach just as far out. */
export function furDetail(g: THREE.InstancedBufferGeometry, shells: number): void {
  if (g.instanceCount === shells && g.attributes.shell) return; let a = layers.get(shells); if (!a) { const s = new Float32Array(shells); for (let i = 0; i < shells; i++) s[i] = (i + 1) / shells; layers.set(shells, (a = new THREE.InstancedBufferAttribute(s, 1))); }
  g.setAttribute('shell', a); g.instanceCount = shells;
}
export function furMaterial(length: number, time: { value: number }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uLen = { value: length }; s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float shell; attribute float fur; uniform float uLen; uniform float uTime; varying float vShell; varying vec3 vRest; varying float vFur;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vShell = shell; vRest = position; vFur = fur;
      vec3 comb = normalize(normal + vec3(0.0, -0.55, -0.45) * shell);
      comb.x += sin(uTime * 1.7 + position.z * 18.0) * 0.05 * shell;
      transformed += comb * fur * uLen * shell;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vShell; varying vec3 vRest; varying float vFur;
      float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 q = vRest * 430.0; vec3 c = floor(q); float r = h31(c);
      float clump = h31(floor(vRest * 95.0));
      float d = length(fract(q) - 0.5);
      if (r * 0.8 + clump * 0.35 < vShell * 0.98 || d > 0.95 - vShell * 0.52 || vFur < 0.0012) discard;
      diffuseColor.rgb *= mix(0.8, 1.08, vShell) * (0.9 + 0.2 * r);`);
  };
  return m;
}
