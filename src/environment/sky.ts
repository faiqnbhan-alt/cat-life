import * as THREE from 'three';

/** What the sky looks like at each hour. Shared by the dome, the sun, the pond and the mist. */
type Stops = [number, string][];
const tmp = new THREE.Color();
export const at = (stops: Stops, h: number, out: THREE.Color): THREE.Color => { for (let i = 0; i < stops.length - 1; i++) { const [a, ca] = stops[i], [b, cb] = stops[i + 1]; if (h >= a && h <= b) return out.set(ca).lerp(tmp.set(cb), (h - a) / (b - a)); } return out.set(stops[0][1]); };
export const plain = {
  sky: [[0, '#0b1433'], [5, '#141c44'], [6.4, '#7f8fc9'], [8, '#6db7e8'], [13, '#4ea6e6'], [17, '#69aee0'], [18.8, '#7a6fb8'], [20.2, '#1d2354'], [24, '#0b1433']] as Stops,
  horizon: [[0, '#1b2750'], [5, '#2f3566'], [6.4, '#ffb48a'], [8, '#d9efff'], [13, '#cdeaff'], [17, '#ffe7c2'], [18.7, '#ff9a6b'], [20.2, '#3b3f7a'], [24, '#1b2750']] as Stops,
  sun: [[0, '#8fa8e8'], [5.5, '#8fa8e8'], [6.6, '#ffb27a'], [8.5, '#ffe6bf'], [13, '#fff4e2'], [17, '#ffd9a0'], [18.8, '#ff9a5c'], [20, '#8fa8e8'], [24, '#8fa8e8']] as Stops,
};
/** The film look: deeper blue days, peach mornings and evenings, cool light from the open sky. */
export const film = {
  sky: [[0, '#0a1638'], [5, '#15224f'], [6.3, '#6f8bd0'], [8, '#3f9ce6'], [13, '#2c8be2'], [16.6, '#4a9be0'], [18.2, '#7f93d2'], [19, '#6a6bb4'], [20.2, '#1b2a62'], [24, '#0a1638']] as Stops,
  middle: [[0, '#14265a'], [5, '#2a3a78'], [6.3, '#ffc39a'], [8, '#93cdf4'], [13, '#7cc0f2'], [16.6, '#ffdcae'], [18.2, '#ffb98a'], [19, '#f2908a'], [20.2, '#34407f'], [24, '#14265a']] as Stops,
  horizon: [[0, '#22366e'], [5, '#4a4f8c'], [6.3, '#ffa878'], [8, '#dff2ff'], [13, '#d3eeff'], [16.6, '#ffe2b4'], [18.2, '#ffa268'], [19, '#ff8a5e'], [20.2, '#4b4f8e'], [24, '#22366e']] as Stops,
  sun: [[0, '#8fa8e8'], [5.5, '#8fa8e8'], [6.5, '#ffa566'], [8.4, '#ffdcae'], [13, '#fff1da'], [16.4, '#ffd59a'], [17.8, '#ffb068'], [18.9, '#ff8844'], [20, '#8fa8e8'], [24, '#8fa8e8']] as Stops,
  /** Light from the open sky, which fills the shadows. */
  fill: [[0, '#7384c4'], [5.4, '#7a8ccc'], [6.6, '#b9c2ee'], [8.5, '#dbe8ff'], [13, '#e2eeff'], [16.4, '#e0e0f6'], [18, '#b4b6ea'], [19.2, '#8890d4'], [20.4, '#7384c4'], [24, '#7384c4']] as Stops,
};

/** From the ground to the sun, unit length. */
export const sunDirection = new THREE.Vector3(0, 1, 0);
export const skyUniforms = { a: { value: new THREE.Color() }, m: { value: new THREE.Color() }, b: { value: new THREE.Color() }, s: { value: new THREE.Vector3(0, 1, 0) }, sc: { value: new THREE.Color() }, t: { value: 0 }, dark: { value: 0 } };
export function skyMaterial(rich: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, defines: rich ? { RICH: '' } : {}, uniforms: skyUniforms,
    vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: /* glsl */`varying vec3 v; uniform vec3 a,m,b,s,sc; uniform float t,dark;
      #ifdef RICH
        float h21(vec2 p){ p = fract(p*vec2(123.34,345.45)); p += dot(p,p+34.345); return fract(p.x*p.y); }
        float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
        float puff(vec2 p){ float n = vn(p)*.52 + vn(p*2.1+7.)*.27 + vn(p*4.3+3.)*.14 + vn(p*8.7)*.07; return n; }
      #endif
      void main(){
        vec3 d = normalize(v), l = normalize(s); float h = clamp(d.y,0.,1.), g = max(dot(d,l),0.);
        #ifdef RICH
          vec3 c = mix(b, m, smoothstep(0.,.2,h)); c = mix(c, a, smoothstep(.1,.72,h));
          c += sc*(pow(g,1400.)*6.*(1.-dark*.6) + pow(g,60.)*.28 + pow(g,6.)*.2);
          if (d.y > .015) {
            vec2 p = d.xz/(d.y+.16)*1.15 + vec2(t*.006, t*.002); float n = puff(p), k = smoothstep(.5,.72,n)*smoothstep(.015,.14,d.y);
            float under = smoothstep(.0,.2, puff(p + l.xz*.16) - n + .1);
            vec3 lit = mix(vec3(1.02), sc*1.25, .45) + sc*pow(g,8.)*.5, shade = mix(a, m, .55)*.92 + .08;
            c = mix(c, mix(lit, shade, under*.75)*(1.-dark*.86), k*(.9-dark*.45));
          }
        #else
          vec3 c = mix(b,a,pow(h,.55)); c += sc*(pow(g,900.)*3. + pow(g,9.)*.18);
        #endif
        gl_FragColor = vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
}
