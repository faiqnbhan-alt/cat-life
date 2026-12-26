import { expect, it } from 'vitest';
import { createWorld, run } from './helpers';
import { startHideSeek } from '../../src/ai/hideSeek';
import { hide, setAction } from '../../src/interactions/catActions';
import { HUMAN_IDS } from '../../src/game/types';

it('hide and seek is winnable but not free', () => {
  let won = 0, lost = 0, checks = 0; const by: Record<string, [number, number]> = {}; const N = 90;
  for (let i = 0; i < N; i++) {
    const w = createWorld(); w.controlled = true; w.nextEvent = 1e9; w.minutes = 600; run(w, 4);
    startHideSeek(w, HUMAN_IDS[i % 3]); run(w, 5); const spots = w.spots.filter((s) => s.kind === 'hide'), s = spots[i % spots.length];
    const a = s.catApproach!; w.cat.action = null; w.cat.arcs = []; w.cat.pos = { x: a.x, y: 0, z: a.z }; setAction(w, w.cat, hide(w, w.cat, s, 9999));
    let t = 0; while (w.hs.phase !== 'won' && w.hs.phase !== 'lost' && t < 130) { run(w, 1); t++; }
    const k = (by[s.hideType!] ??= [0, 0]); if (w.hs.phase === 'won') { won++; k[0]++; } else { lost++; k[1]++; } checks += w.hs.checks;
  }
  console.log(`won ${won} of ${N}, ${(checks / N).toFixed(1)} checks a game`, JSON.stringify(by)); expect(won / N).toBeGreaterThan(0.4); expect(won / N).toBeLessThan(0.92);
});

it('leaves a hidden cat in peace after a round, and lets a real game replace a casual search', () => {
  const w = createWorld(); w.controlled = true; w.nextEvent = 1e9; const c = w.cat, s = w.spotById['boxLiving2:hide0']; c.pos = { ...s.pos }; setAction(w, c, hide(w, c, s, 9999)); run(w, 2);
  startHideSeek(w, 'dhilah'); w.hs.t = 0.1; run(w, 0.5); w.hs.t = 0.1; run(w, 0.5); expect(w.hs.phase).toBe('won'); w.hs.phase = 'off'; run(w, 20); expect(w.hs.phase).toBe('off');
  startHideSeek(w, 'fahim', true); expect(w.hs.casual).toBe(true); startHideSeek(w, 'dhilah'); expect(w.hs.casual).toBe(false); expect(w.hs.phase).toBe('count');
});
