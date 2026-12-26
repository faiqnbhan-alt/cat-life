import { beforeEach } from 'vitest';

/** The game rolls dice for moods and wandering. Every test gets the same rolls each time, so a
 *  failure always means something changed and never just bad luck. SEED=2 tries other rolls. */
function seed(): void { let s = Number(process.env.SEED ?? 1) * 7919 + 17; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Once for what a file works out while it loads, then again before every test.
seed(); beforeEach(seed);
