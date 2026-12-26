/** Reading a controller. Pure, so it can be tested without one. Button numbers follow the
 *  browser's standard layout, which Xbox, PlayStation and most other pads report. */
export const PAD = { jump: 0, hide: 1, interact: 2, meow: 3, cycle: 4, centre: 11, runL: 6, runR: 7, need: 12, goals: 13, groom: 14, nap: 15, switchCat: 5, photo: 8, pause: 9 } as const;
export type PadAction = keyof typeof PAD;
/** What to print next to an action when a controller is being used. */
export const PAD_NAMES: Record<string, string> = { move: 'Left stick', look: 'Right stick', jump: 'A', hide: 'B', interact: 'X', meow: 'Y', cycle: 'LB', switchCat: 'RB', run: 'RT', centre: 'Right stick press', need: 'D-pad up', goals: 'D-pad down', groom: 'D-pad left', nap: 'D-pad right', photo: 'View', pause: 'Menu' };
const PS: Record<string, string> = { A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', RT: 'R2', View: 'Create', Menu: 'Options' };
export const padName = (id: string, device: string): string | undefined => { const n = PAD_NAMES[id]; return n && device === 'ps' ? PS[n] ?? n : n; };
export interface PadState { buttons: readonly { pressed: boolean; value: number }[]; axes: readonly number[] }

const DEAD = 0.18;
/** Sticks never rest exactly in the middle, and small pushes should mean small moves. */
export function axis(x: number, y: number): { x: number; y: number } { const l = Math.hypot(x, y); if (l < DEAD) return { x: 0, y: 0 }; const n = Math.min(1, (l - DEAD) / (1 - DEAD)), k = (n * (0.4 + 0.6 * n)) / l; return { x: x * k, y: y * k }; }
/** Buttons that went down since the last look. `was` is updated. */
export function padEdges(was: Set<number>, p: PadState): number[] { const out: number[] = []; p.buttons.forEach((b, i) => { const on = b.pressed || b.value > 0.5; if (on && !was.has(i)) { was.add(i); out.push(i); } else if (!on) was.delete(i); }); return out; }

export type Way = 'up' | 'down' | 'left' | 'right';
export interface Rect { left: number; top: number; right: number; bottom: number }
/** The button to move to. Near and straight ahead beats far or off to the side. */
export function pickFocus(list: Rect[], from: number, way: Way): number {
  if (!list.length) return -1; if (from < 0 || !list[from]) return 0;
  const mid = (r: Rect): [number, number] => [(r.left + r.right) / 2, (r.top + r.bottom) / 2], a = list[from], [ax, ay] = mid(a), flat = way === 'left' || way === 'right', s = way === 'down' || way === 'right' ? 1 : -1; let best = -1, score = Infinity;
  list.forEach((r, i) => {
    if (i === from) return; const [x, y] = mid(r), ahead = (flat ? x - ax : y - ay) * s; if (ahead < 2) return;
    const aside = flat ? Math.max(0, r.top - a.bottom, a.top - r.bottom) + Math.abs(y - ay) * 0.2 : Math.max(0, r.left - a.right, a.left - r.right) + Math.min(Math.abs(x - ax), Math.abs(r.left - a.left)) * 0.2, v = ahead + aside * 3; if (v < score) { score = v; best = i; }
  });
  if (best >= 0 || flat) return best < 0 ? from : best;
  // Off the end: come back in at the other side.
  let end = from, far = -Infinity; list.forEach((r, i) => { const v = -(mid(r)[1] - ay) * s; if (v > far) { far = v; end = i; } }); return end;
}
