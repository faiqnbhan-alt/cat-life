import type { HideType, HumanId, SpotKind } from '../game/types';

/** Pure descriptions of furniture. No three.js here, so the simulation and unit tests can
 *  use the same house as the renderer. */
export type Mat = 'wood' | 'paint' | 'fabric' | 'metal' | 'glass' | 'ceramic' | 'plastic' | 'leaf' | 'glow' | 'paper' | 'rattan' | 'shag' | 'mirror' | 'water' | 'cloth';
export interface Part {
  shape: 'box' | 'cyl' | 'ball' | 'cone' | 'torus' | 'drape';
  mat: Mat; color: string;
  size: [number, number, number];
  pos: [number, number, number];
  rot: [number, number, number];
  round: number; seg: number;
  /** Parts that better devices draw in a richer way: round leaves, small flowers and pond water. */
  tag?: 'foliage' | 'bloom' | 'pond';
}
/** Axis-aligned solid: x0..x1, y0..y1, z0..z1. */
export interface Box { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; f: string; cam: boolean; see: boolean }
export interface LocalSpot {
  kind: SpotKind; x: number; y: number; z: number; yaw: number; label: string;
  comfort?: number; hideType?: HideType; owner?: HumanId; use?: 'eat' | 'tv' | 'relax' | 'desk'; scratchType?: string;
}
export interface PropSlot { type: string; x: number; y: number; z: number; yaw: number }

interface PartOpts { round?: number; rx?: number; ry?: number; rz?: number; seg?: number; tag?: Part['tag'] }

export class FurnitureBuilder {
  parts: Part[] = [];
  solids: { w: number; h: number; d: number; x: number; y: number; z: number; cam: boolean; see: boolean }[] = [];
  spots: LocalSpot[] = [];
  props: PropSlot[] = [];

  /** Rounded box. x, y, z is the centre. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, mat: Mat, color: string, o: PartOpts = {}): this {
    return this.push('box', [w, h, d], x, y, z, mat, color, { round: 0.015, ...o });
  }
  cyl(rTop: number, rBottom: number, h: number, x: number, y: number, z: number, mat: Mat, color: string, o: PartOpts = {}): this {
    return this.push('cyl', [rTop, rBottom, h], x, y, z, mat, color, o);
  }
  ball(rx: number, ry: number, rz: number, x: number, y: number, z: number, mat: Mat, color: string, o: PartOpts = {}): this {
    return this.push('ball', [rx, ry, rz], x, y, z, mat, color, o);
  }
  torus(r: number, tube: number, x: number, y: number, z: number, mat: Mat, color: string, o: PartOpts = {}): this {
    return this.push('torus', [r, tube, 0], x, y, z, mat, color, o);
  }
  /** Hanging cloth in soft folds. y is the middle, `seg` the number of folds. */
  drape(w: number, h: number, deep: number, x: number, y: number, z: number, color: string, folds: number): this { return this.push('drape', [w, h, deep], x, y, z, 'cloth', color, { seg: folds }); }
  private push(shape: Part['shape'], size: [number, number, number], x: number, y: number, z: number, mat: Mat, color: string, o: PartOpts): this {
    this.parts.push({ shape, mat, color, size, pos: [x, y, z], rot: [o.rx ?? 0, o.ry ?? 0, o.rz ?? 0], round: o.round ?? 0, seg: o.seg ?? 20, ...(o.tag ? { tag: o.tag } : {}) });
    return this;
  }
  /** Collision box. y is the bottom. */
  solid(w: number, h: number, d: number, x: number, y: number, z: number, o: { cam?: boolean; see?: boolean } = {}): this {
    this.solids.push({ w, h, d, x, y, z, cam: o.cam ?? h > 1.1, see: o.see ?? true });
    return this;
  }
  /** Rounded box that is also solid. */
  sbox(w: number, h: number, d: number, x: number, y: number, z: number, mat: Mat, color: string, o: PartOpts = {}): this {
    return this.box(w, h, d, x, y, z, mat, color, o).solid(w, h, d, x, y - h / 2, z);
  }
  legs(w: number, d: number, h: number, t: number, mat: Mat, color: string, solid = true): this {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * (w / 2 - t), z = sz * (d / 2 - t);
      this.cyl(t / 2, t / 2.6, h, x, h / 2, z, mat, color, { seg: 10 });
      if (solid) this.solid(t, h, t, x, 0, z, { cam: false, see: false });
    }
    return this;
  }
  spot(s: LocalSpot): this { this.spots.push(s); return this; }
  prop(type: string, x: number, y: number, z: number, yaw = 0): this { this.props.push({ type, x, y, z, yaw }); return this; }
}
