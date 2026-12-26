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
/** Ears are thin enough for the sun to shine through. They are the highest part of the resting cat. */
export const EAR = 'smoothstep(0.392, 0.425, vRest.y)';
/** Light through an ear is warm, whatever colour the fur is. */
export const throughEars = (m: THREE.MeshStandardMaterial): void => { m.defines = { ...m.defines, BACKLIGHT: `( ${EAR} )`, BACKCOLOR: 'vec3( 0.62, 0.17, 0.09 )' }; };
export function furMaterial(length: number, time: { value: number }): THREE.MeshStandardMaterial {
  // Strands cover part of a pixel at their edges, so they fade out instead of flickering.
  // They leave no depth behind: corner shading would otherwise find dark specks between them.
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, alphaToCoverage: true, depthWrite: false });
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
      if (vFur < 0.0012) discard;
      // At the outline one direction is always squeezed, so go by the other one: tips there stay wispy.
      vec3 q = vRest * 430.0; float r = h31(floor(q)), clump = h31(floor(vRest * 95.0)), blurry = min(length(dFdx(q)), length(dFdy(q)));
      // Each strand is a little cone: widest at the root, and only the longest reach the last layer.
      float d = length(fract(q) - 0.5), wide = 0.95 - vShell * 0.52, tall = r * 0.8 + clump * 0.35 - vShell * 0.98, soft = max(0.05, blurry * 0.7);
      float strand = smoothstep(-soft, soft, wide - d) * smoothstep(-0.05, 0.05, tall);
      // Seen from further away the strands are finer than a pixel, so use how much they cover on average.
      strand = mix(strand, saturate(1.1 - vShell * 1.15), smoothstep(1.1, 2.4, blurry));
      if (strand < 0.3) discard; diffuseColor.a = strand;
      // Deep in the coat it is darker and warmer; the tips catch the light.
      diffuseColor.rgb *= mix(mix(vec3(0.55, 0.47, 0.44), vec3(0.8, 0.75, 0.73), dot(diffuseColor.rgb, vec3(0.333))), vec3(1.08), pow(vShell, 0.55)) * (0.93 + 0.14 * r);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float rim = 1.0 - saturate(dot(normal, normalize(vViewPosition))); rim = rim * rim * rim * vShell; reflectedLight.indirectDiffuse += irradiance * RECIPROCAL_PI * mix(diffuseColor.rgb, vec3(1.0, 0.95, 0.88), 0.32) * rim * 1.15; }`);
  };
  return m;
}
