import { CATS } from '../config/cats';
import { HUMANS } from '../config/humans';
import { roomAt, ROOM_BY_ID } from '../environment/layout';
import type { World } from '../game/world';
import type { CatId, V3 } from '../game/types';

/** Every sound is synthesised, so nothing needs a licence. Starts on the first tap or key. */
export class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode; private sfx!: GainNode; private amb!: GainNode; private music!: GainNode; private noiseBuf!: AudioBuffer;
  vol = { master: 0.8, sfx: 0.9, ambience: 0.6, music: 0.35 }; ear: V3 & { yaw: number } = { x: 0, y: 1, z: 0, yaw: 0 };
  private bird = 3; private note = 2; private step = 0; private birds!: GainNode; private room!: GainNode; private night!: GainNode;
  /** Sounds played so far, by name. Used by the tests. */
  played: Record<string, number> = {};
  start(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!C) return; const c = (this.ctx = new C());
    const comp = c.createDynamicsCompressor(); comp.connect(c.destination); this.master = c.createGain(); this.master.connect(comp); const bus = (): GainNode => { const g = c.createGain(); g.connect(this.master); return g; }; this.sfx = bus(); this.amb = bus(); this.music = bus();
    this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.setVolumes(); this.beds();
  }
  setVolumes(v = this.vol): void { this.vol = v; if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(v.master, t, 0.05); this.sfx.gain.setTargetAtTime(v.sfx, t, 0.05); this.amb.gain.setTargetAtTime(v.ambience, t, 0.05); this.music.gain.setTargetAtTime(v.music, t, 0.05); }
  suspend(on: boolean): void { if (!this.ctx) return; if (on) void this.ctx.suspend(); else void this.ctx.resume(); }

  private out(pos: V3 | undefined, vol: number): GainNode | null {
    const c = this.ctx; if (!c || c.state !== 'running') return null; const g = c.createGain(); let v = vol, pan = 0;
    if (pos) { const dx = pos.x - this.ear.x, dz = pos.z - this.ear.z, d = Math.hypot(dx, dz, pos.y - this.ear.y); v *= 1 / (1 + (d / 2.6) ** 2); if (roomAt(pos.x, pos.z) !== roomAt(this.ear.x, this.ear.z)) v *= 0.55; pan = Math.max(-0.8, Math.min(0.8, ((dx * Math.cos(this.ear.yaw) - dz * Math.sin(this.ear.yaw)) / (d + 0.6)))); if (v < 0.006) return null; }
    g.gain.value = v; const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.sfx); setTimeout(() => { g.disconnect(); p.disconnect(); }, 4000); return g;
  }
  private tone(o: AudioNode, f: number, dur: number, vol: number, type: OscillatorType = 'sine', to = f, delay = 0, attack = 0.004): void { const c = this.ctx as AudioContext, t = c.currentTime + delay, q = c.createOscillator(), g = c.createGain(); q.type = type; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); q.connect(g); g.connect(o); q.start(t); q.stop(t + dur + 0.02); }
  private noise(o: AudioNode, dur: number, vol: number, freq: number, q = 1, type: BiquadFilterType = 'bandpass', to = freq, delay = 0): void { const c = this.ctx as AudioContext, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseBuf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(o); s.start(t, Math.random()); s.stop(t + dur + 0.02); }
  /** A voice: buzzy source through moving vowel filters. Used for cats and people. */
  private voice(o: AudioNode, f0: number[], dur: number, vowels: [number, number][], vol: number, delay = 0, vibrato = 5): void {
    const c = this.ctx as AudioContext, t = c.currentTime + delay, src = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain(); src.type = 'sawtooth'; f0.forEach((f, i) => { const at = t + (dur * i) / Math.max(1, f0.length - 1); if (i) src.frequency.linearRampToValueAtTime(f, at); else src.frequency.setValueAtTime(f, at); }); lfo.frequency.value = 6; lg.gain.value = vibrato; lfo.connect(lg); lg.connect(src.frequency);
    for (let k = 0; k < 2; k++) { const b = c.createBiquadFilter(), bg = c.createGain(); b.type = 'bandpass'; b.Q.value = k ? 7 : 5; bg.gain.value = k ? 0.6 : 1; vowels.forEach((v, i) => { const at = t + (dur * i) / Math.max(1, vowels.length - 1); if (i) b.frequency.linearRampToValueAtTime(v[k], at); else b.frequency.setValueAtTime(v[k], at); }); src.connect(b); b.connect(bg); bg.connect(g); }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.18); g.gain.setValueAtTime(vol, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(o); src.start(t); lfo.start(t); src.stop(t + dur + 0.03); lfo.stop(t + dur + 0.03);
  }
  meow(id: CatId, pos?: V3): void { this.count('meow'); const o = this.out(pos, 0.9); if (!o) return; const v = CATS[id].voice, r = 0.92 + Math.random() * 0.16, b = 520 * v * r, d = 0.45 + Math.random() * 0.3; this.voice(o, [b * 0.8, b * 1.25, b * 1.1, b * 0.72], d, [[420, 1900], [900, 1700], [950, 1500], [480, 1000]], 0.9, 0, 9); }
  impact(mat: string, s: number, pos: V3): void {
    this.count(`impact.${mat}`); const o = this.out(pos, Math.min(1, 0.25 + s)); if (!o) return; const r = 0.88 + Math.random() * 0.24;
    if (mat === 'glass') { this.tone(o, 2300 * r, 0.32, 0.22); this.tone(o, 3900 * r, 0.22, 0.12); this.noise(o, 0.03, 0.4, 5000); } else if (mat === 'ceramic') { this.tone(o, 1150 * r, 0.17, 0.32); this.tone(o, 2700 * r, 0.1, 0.16); this.noise(o, 0.03, 0.4, 3000); } else if (mat === 'metal') { this.tone(o, 780 * r, 0.5, 0.2, 'triangle'); this.tone(o, 1930 * r, 0.42, 0.13); this.tone(o, 3210 * r, 0.26, 0.07); this.noise(o, 0.03, 0.35, 2600); }
    else if (mat === 'wood') { this.tone(o, 260 * r, 0.1, 0.5, 'triangle', 150); this.noise(o, 0.05, 0.4, 900); } else if (mat === 'plastic') { this.tone(o, 480 * r, 0.07, 0.35, 'triangle', 300); this.noise(o, 0.04, 0.3, 1700); } else if (mat === 'paper') this.noise(o, 0.1, 0.22, 3400, 0.7); else { this.tone(o, 120 * r, 0.12, 0.45, 'sine', 70); this.noise(o, 0.07, 0.15, 400, 0.6, 'lowpass'); }
  }
  say(id: keyof typeof HUMANS, tone: string, pos: V3, len: number): void {
    this.count(`say.${tone}`); const o = this.out(pos, 0.55); if (!o) return; const f = HUMANS[id].voice, V: [number, number][] = [[700, 1200], [400, 2100], [500, 900], [600, 1700], [350, 800]]; let t = 0; const n = Math.max(2, Math.min(9, Math.round(len / 5)));
    for (let i = 0; i < n; i++) { const up = tone === 'shock' ? 1.35 : tone === 'cross' ? 0.95 : tone === 'happy' ? 1.12 : 1, d = (tone === 'cross' ? 0.09 : 0.12) + Math.random() * 0.05, p = f * up * (1 + (Math.random() - 0.5) * 0.22) * (i === n - 1 && tone !== 'cross' ? 1.12 : 1); this.voice(o, [p, p * (tone === 'cross' ? 0.9 : 1.06)], d, [V[Math.floor(Math.random() * 5)], V[Math.floor(Math.random() * 5)]], tone === 'shock' ? 0.8 : 0.6, t, 2); t += d * 0.93 + (Math.random() < 0.2 ? 0.07 : 0); }
  }
  play(name: string, pos?: V3, vol = 1): void {
    this.count(name); const o = this.out(pos, vol); if (!o) return; const r = 0.9 + Math.random() * 0.2;
    switch (name) {
      case 'scratch': for (let i = 0; i < 3; i++) this.noise(o, 0.085, 0.55, 2600 * r, 1.4, 'bandpass', 1500, i * 0.035); break;
      case 'crunch': for (let i = 0; i < 3; i++) this.noise(o, 0.035, 0.5, 1700 + Math.random() * 1400, 2.4, 'bandpass', 1200, i * 0.06 + Math.random() * 0.02); break;
      case 'munch': this.noise(o, 0.07, 0.25, 900 * r, 1.5); break;
      case 'lap': this.tone(o, 620 * r, 0.06, 0.25, 'sine', 1250); this.noise(o, 0.04, 0.12, 3800, 1); break;
      case 'yawn': this.voice(o, [360, 520, 300], 0.85, [[500, 1500], [900, 1300], [400, 900]], 0.35, 0, 3); break;
      case 'dig': this.noise(o, 0.16, 0.4, 1500 * r, 0.8, 'bandpass', 700); break; case 'pat': this.noise(o, 0.05, 0.4, 520 * r, 1, 'lowpass'); break; case 'sneeze': this.noise(o, 0.14, 0.6, 3600, 0.9, 'bandpass', 1400, 0.45); this.tone(o, 900, 0.09, 0.2, 'triangle', 480, 0.44); break;
      case 'shatter': for (let i = 0; i < 11; i++) this.tone(o, 1700 + Math.random() * 4200, 0.09 + Math.random() * 0.3, 0.14, 'sine', 1500 + Math.random() * 3500, Math.random() * 0.16); this.noise(o, 0.24, 0.75, 4800, 0.6, 'highpass'); break;
      case 'swish': this.noise(o, 0.34, 0.3, 700 * r, 0.8, 'bandpass', 1900); break; case 'clunk': this.tone(o, 190 * r, 0.12, 0.5, 'triangle', 110); this.noise(o, 0.05, 0.3, 800); break; case 'click': this.noise(o, 0.02, 0.5, 2600, 2); break; case 'rustle': for (let i = 0; i < 4; i++) this.noise(o, 0.09, 0.22, 2600 + Math.random() * 1600, 0.8, 'bandpass', 1900, i * 0.1); break;
      case 'pour': for (let i = 0; i < 15; i++) this.noise(o, 0.035, 0.32, 1500 + Math.random() * 2200, 3, 'bandpass', 1500, i * 0.05); break; case 'tap': this.noise(o, 1.5, 0.22, 2300, 0.5, 'bandpass', 1700); break; case 'sizzle': this.noise(o, 0.7, 0.12, 5200, 0.6, 'highpass'); break;
      case 'shutter': this.tone(o, 1900, 0.03, 0.12, 'square', 700); this.tone(o, 900, 0.05, 0.12, 'square', 260, 0.09); break;
      case 'jingle': for (let i = 0; i < 9; i++) this.tone(o, [3100, 3700, 4200, 2800][i % 4] * r, 0.12, 0.13 * (1 - i * 0.09), 'triangle', 3000, i * 0.055 + Math.random() * 0.02); break;
      case 'purr': this.purrNow(o); break;
      case 'sparkle': [1568, 2093, 2637].forEach((f, i) => this.tone(o, f, 0.3, 0.13, 'sine', f, i * 0.07)); break; case 'collect': [784, 1175, 1568, 2349].forEach((f, i) => this.tone(o, f, 0.3, 0.2, 'triangle', f, i * 0.065)); break;
      case 'levelup': [523, 659, 784, 1047, 1319].forEach((f, i) => { this.tone(o, f, 0.5, 0.2, 'triangle', f, i * 0.09); this.tone(o, f * 2, 0.4, 0.06, 'sine', f * 2, i * 0.09); }); break;
      case 'achievement': [659, 831, 988, 1319].forEach((f, i) => this.tone(o, f, 0.65, 0.18, 'triangle', f, i * 0.12)); break; case 'mission': [784, 988, 1175].forEach((f, i) => this.tone(o, f, 0.35, 0.18, 'triangle', f, i * 0.1)); break;
      case 'win': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(o, f, 0.4, 0.2, 'triangle', f, i * 0.13)); break; case 'lose': [440, 392, 330].forEach((f, i) => this.tone(o, f, 0.4, 0.18, 'triangle', f * 0.97, i * 0.2)); break; case 'ui': this.tone(o, 880, 0.06, 0.13, 'triangle', 1180); break; case 'uiBack': this.tone(o, 760, 0.07, 0.12, 'triangle', 520); break;
    }
  }
  private purrNow(o: AudioNode): void { const c = this.ctx as AudioContext, t = c.currentTime, n = c.createBufferSource(), f = c.createBiquadFilter(), am = c.createOscillator(), ag = c.createGain(), g = c.createGain(); n.buffer = this.noiseBuf; n.loop = true; f.type = 'lowpass'; f.frequency.value = 260; am.type = 'sawtooth'; am.frequency.value = 25; ag.gain.value = 0.5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.95, t + 0.3); g.gain.setValueAtTime(0.95, t + 2.1); g.gain.linearRampToValueAtTime(0, t + 2.7); const m = c.createGain(); m.gain.value = 0.5; am.connect(ag); ag.connect(m.gain); n.connect(f); f.connect(m); m.connect(g); g.connect(o); n.start(t); am.start(t); n.stop(t + 2.8); am.stop(t + 2.8); }
  private count(n: string): void { this.played[n] = (this.played[n] ?? 0) + 1; }
  /** Room hum by day, crickets by night. */
  private beds(): void { const c = this.ctx as AudioContext; const bed = (freq: number, q: number, type: BiquadFilterType): GainNode => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseBuf; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.amb); s.start(); return g; }; this.room = bed(180, 0.4, 'lowpass'); this.birds = bed(900, 0.3, 'bandpass'); const cr = c.createOscillator(), am = c.createOscillator(), ag = c.createGain(), g = c.createGain(); cr.type = 'triangle'; cr.frequency.value = 4300; am.type = 'square'; am.frequency.value = 17; ag.gain.value = 0.5; g.gain.value = 0; const m = c.createGain(); m.gain.value = 0.5; am.connect(ag); ag.connect(m.gain); cr.connect(m); m.connect(g); g.connect(this.amb); cr.start(); am.start(); this.night = g; }
  tick(w: World, dt: number): void {
    const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime, out = !ROOM_BY_ID[roomAt(this.ear.x, this.ear.z)].indoor, n = w.isNight;
    this.room.gain.setTargetAtTime(out ? 0.02 : 0.07, t, 0.6); this.birds.gain.setTargetAtTime(out ? 0.05 : 0.006, t, 0.6); this.night.gain.setTargetAtTime(n ? (out ? 0.018 : 0.004) : 0, t, 0.8);
    if ((this.bird -= dt) < 0) { this.bird = 2 + Math.random() * 6; if (!n) { const g = c.createGain(); g.gain.value = out ? 0.25 : 0.05; g.connect(this.amb); const f = 2300 + Math.random() * 1500; for (let i = 0; i < 2 + Math.random() * 4; i++) this.tone(g, f * (1 + Math.random() * 0.2), 0.09, 0.3, 'sine', f * 1.35, i * 0.13); } }
    // A slow, sleepy tune built from a pentatonic scale
    if ((this.note -= dt) < 0) { const S = n ? [262, 294, 349, 392, 440] : [294, 330, 392, 440, 494, 587], beat = n ? 0.95 : 0.62; this.note = beat * (Math.random() < 0.3 ? 2 : 1); const f = S[Math.floor(Math.random() * S.length)]; this.tone(this.music, f, 1.5, 0.2, 'triangle', f, 0, 0.012); if (this.step++ % 4 === 0) { this.tone(this.music, S[(this.step / 4) % 3 | 0] / 2, 2.6, 0.2, 'sine', S[(this.step / 4) % 3 | 0] / 2, 0, 0.03); } if (w.chaos > 60 && this.step % 2) this.tone(this.music, f * 1.5, 0.2, 0.1, 'triangle', f * 1.5, 0.12); }
  }
}
export const audio = new AudioEngine();
export function wireAudio(w: World): void {
  const b = w.bus;
  b.on('sound', (e) => audio.play(e.name, e.pos, e.vol)); b.on('meow', (e) => audio.meow(e.cat, e.pos)); b.on('impact', (e) => audio.impact(e.material, e.strength, e.pos)); b.on('jump', (e) => audio.play('pat', e.pos, 0.35)); b.on('land', (e) => audio.impact('soft', 0.12 + e.drop * 0.05, e.pos));
  b.on('humanSay', (e) => audio.say(e.human, e.tone, w.humans[e.human].pos, e.text.length)); b.on('hideWon', () => audio.play('win')); b.on('hideLost', () => audio.play('lose'));
  b.on('step', (e) => { if (e.human) audio.impact('wood', -0.13, e.pos); else audio.play('pat', e.pos, e.run ? 0.14 : 0.07); });
}
