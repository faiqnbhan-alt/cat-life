import type { Box } from '../environment/builder';
import { NORTH } from '../environment/layout';

export type NavKind = 'cat' | 'human';
export interface P2 { x: number; z: number }
const CELL = 0.12, X0 = -9.2, X1 = 11.2, Z0 = -7.8, Z1 = 15.2;
const W = Math.ceil((X1 - X0) / CELL), H = Math.ceil((Z1 - Z0) / CELL);
const SQ2 = Math.SQRT2;

/** Grid navigation with A*, connectivity and path smoothing. One grid per body size. */
export class NavGrid {
  readonly open = new Uint8Array(W * H);
  /** Extra cost near obstacles, so characters keep to the middle of rooms. */
  private cost = new Float32Array(W * H);
  private region = new Int32Array(W * H);
  private main = 0;
  private g = new Float32Array(W * H);
  private from = new Int32Array(W * H);
  private stamp = new Int32Array(W * H);
  private closed = new Int32Array(W * H);
  private run = 0;

  constructor(boxes: Box[], kind: NavKind) {
    const r = kind === 'cat' ? 0.115 : 0.2, lo = kind === 'cat' ? 0.1 : 0.12, hi = kind === 'cat' ? 0.25 : 1.6;
    this.open.fill(1);
    const near = new Uint8Array(W * H);
    const mark = (b: Box, pad: number, a: Uint8Array, v: number): void => {
      const i0 = Math.max(0, Math.floor((b.x0 - pad - X0) / CELL)), i1 = Math.min(W - 1, Math.floor((b.x1 + pad - X0) / CELL));
      const j0 = Math.max(0, Math.floor((b.z0 - pad - Z0) / CELL)), j1 = Math.min(H - 1, Math.floor((b.z1 + pad - Z0) / CELL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = X0 + (i + 0.5) * CELL, z = Z0 + (j + 0.5) * CELL;
        const dx = Math.max(b.x0 - x, 0, x - b.x1), dz = Math.max(b.z0 - z, 0, z - b.z1);
        if (dx * dx + dz * dz < pad * pad) a[j * W + i] = v;
      }
    };
    for (const b of boxes) if (b.y0 < hi && b.y1 > lo) { mark(b, r, this.open, 0); mark(b, r + 0.16, near, 1); }
    for (let k = 0; k < W * H; k++) {
      const x = X0 + ((k % W) + 0.5) * CELL, z = Z0 + (Math.floor(k / W) + 0.5) * CELL;
      const inHouse = x > -8 && x < 8 && z > NORTH && z < 6, inBalc = x >= 8 && x < 11 && z > -2.6 && z < 2.8, inGarden = x > -9 && x < 8 && z >= 6 && z < 15;
      if (!inHouse && !inBalc && !inGarden) this.open[k] = 0;
      this.cost[k] = near[k] ? 0.9 : 0;
    }
    let id = 0; let bestN = 0;
    const st: number[] = [];
    for (let k = 0; k < W * H; k++) {
      if (!this.open[k] || this.region[k]) continue;
      id++; let n = 0; st.push(k); this.region[k] = id;
      while (st.length) { const c = st.pop() as number; n++; for (const d of [1, -1, W, -W]) { const q = c + d; if (q >= 0 && q < W * H && this.open[q] && !this.region[q]) { this.region[q] = id; st.push(q); } } }
      if (n > bestN) { bestN = n; this.main = id; }
    }
  }
  private idx(x: number, z: number): number { const i = Math.floor((x - X0) / CELL), j = Math.floor((z - Z0) / CELL); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; }
  private at(k: number): P2 { return { x: X0 + ((k % W) + 0.5) * CELL, z: Z0 + (Math.floor(k / W) + 0.5) * CELL }; }
  ok(x: number, z: number): boolean { const k = this.idx(x, z); return k >= 0 && this.region[k] === this.main; }

  /** Closest reachable walkable point. */
  nearest(x: number, z: number, max = 2.5): P2 | null {
    if (this.ok(x, z)) return { x, z };
    const ci = Math.floor((x - X0) / CELL), cj = Math.floor((z - Z0) / CELL), R = Math.ceil(max / CELL);
    let best = -1, bd = Infinity;
    for (let r = 1; r <= R; r++) {
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || i < 0 || j < 0 || i >= W || j >= H) continue;
        const k = j * W + i; if (this.region[k] !== this.main) continue;
        const p = this.at(k), d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; best = k; }
      }
      if (best >= 0 && (r - 1) * CELL > Math.sqrt(bd)) break;
    }
    return best >= 0 ? this.at(best) : null;
  }
  clear(a: P2, b: P2): boolean {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / (CELL * 0.5));
    for (let i = 0; i <= n; i++) { const t = n ? i / n : 0, k = this.idx(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t); if (k < 0 || !this.open[k]) return false; }
    return true;
  }
  path(from: P2, to: P2): P2[] | null {
    const s = this.nearest(from.x, from.z), e = this.nearest(to.x, to.z);
    if (!s || !e) return null;
    const a = this.idx(s.x, s.z), b = this.idx(e.x, e.z);
    if (a === b) return [e];
    const run = ++this.run, bi = b % W, bj = Math.floor(b / W);
    const h = (k: number): number => { const dx = Math.abs((k % W) - bi), dz = Math.abs(Math.floor(k / W) - bj); return Math.max(dx, dz) + (SQ2 - 1) * Math.min(dx, dz); };
    const heap: number[] = [], pri: number[] = [];
    const push = (k: number, f: number): void => { let i = heap.length; heap.push(k); pri.push(f); while (i) { const p = (i - 1) >> 1; if (pri[p] <= f) break; heap[i] = heap[p]; pri[i] = pri[p]; i = p; } heap[i] = k; pri[i] = f; };
    const pop = (): number => { const top = heap[0], k = heap.pop() as number, f = pri.pop() as number, n = heap.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && pri[c + 1] < pri[c]) c++; if (pri[c] >= f) break; heap[i] = heap[c]; pri[i] = pri[c]; i = c; } heap[i] = k; pri[i] = f; } return top; };
    this.g[a] = 0; this.stamp[a] = run; this.from[a] = -1; push(a, h(a));
    let found = false;
    while (heap.length) {
      const k = pop(); if (k === b) { found = true; break; }
      if (this.closed[k] === run) continue; this.closed[k] = run;
      const i = k % W;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const ni = i + di; if (ni < 0 || ni >= W) continue;
        const q = k + dj * W + di; if (q < 0 || q >= W * H || !this.open[q]) continue;
        if (di && dj && (!this.open[k + di] || !this.open[k + dj * W])) continue;
        const ng = this.g[k] + (di && dj ? SQ2 : 1) * (1 + this.cost[q]);
        if (this.stamp[q] !== run || ng < this.g[q] - 1e-4) { this.stamp[q] = run; this.g[q] = ng; this.from[q] = k; push(q, ng + h(q)); }
      }
    }
    if (!found) return null;
    const raw: P2[] = []; for (let k = b; k >= 0; k = this.from[k]) raw.push(this.at(k)); raw.reverse(); raw[raw.length - 1] = e;
    const out: P2[] = []; let i = 0;
    while (i < raw.length - 1) { let j = Math.min(raw.length - 1, i + 26); while (j > i + 1 && !this.clear(raw[i], raw[j])) j--; out.push(raw[j]); i = j; }
    return out;
  }
}
