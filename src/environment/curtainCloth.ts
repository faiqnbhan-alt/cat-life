import * as THREE from 'three';
import { CAT_IDS } from '../game/types';
import { catSpots } from './catSpots';

/** Curtains hang round a cat instead of cutting through it. The cloth is pushed towards the
 *  room by a cat behind it, and towards the window by a cat in front. This only moves what is
 *  drawn: where a cat can walk and hide has not changed. */
const BULGE = /* glsl */`
  attribute vec3 hang; uniform vec4 uCats[${CAT_IDS.length}];
  // hang.xy points from the window into the room, and hang.z is how far this fold is along it.
  float push(vec3 p) {
    float most = 0.0;
    for (int i = 0; i < ${CAT_IDS.length}; i ++) {
      vec4 c = uCats[i]; vec2 d = p.xz - c.xz, n = hang.xy, t = vec2(-n.y, n.x), f = vec2(sin(c.w), cos(c.w)); float up = p.y - c.y; if (up < -0.2 || up > 0.9 || dot(d, d) > 1.4) continue;
      // A cat is longer than it is wide, so its reach depends on which way it is turned.
      float turn = dot(f, n), along = abs(turn), wide = mix(0.33, 0.14, along), at = dot(c.xz, n) - (dot(p.xz, n) - hang.z), deep = mix(0.14, turn * (0.06 - at) > 0.0 ? 0.45 : 0.36, along), k = (1.0 - smoothstep(wide * 0.75, wide + 0.2, abs(dot(d, t)))) * (1.0 - smoothstep(0.3, 0.66, up));
      float out_ = max(0.0, at + deep + 0.03 - hang.z * 0.4), in_ = max(-0.17, min(0.0, at - deep - 0.03 - hang.z * 0.4)), v = mix(out_, in_, smoothstep(-0.02, 0.12, at)) * k; if (abs(v) > abs(most)) most = v;
    }
    return most;
  }`;
export function curtainCloth(m: THREE.MeshStandardMaterial): void {
  m.onBeforeCompile = (s) => {
    s.uniforms.uCats = catSpots;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${BULGE}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      float pushed = push(position);
      if (abs(pushed) > 0.001) { vec3 side = vec3(-hang.y, 0.0, hang.x) * 0.03; float a = push(position + side) - pushed, b = push(position + vec3(0.0, 0.03, 0.0)) - pushed; objectNormal = normalize(objectNormal - sign(dot(objectNormal.xz, hang.xy) + 1e-4) * (side / 0.03 * a + vec3(0.0, b, 0.0)) / 0.03 * 0.8); }`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz += hang.xy * pushed;');
  };
  m.onBeforeCompile.toString = () => 'curtain';
}
