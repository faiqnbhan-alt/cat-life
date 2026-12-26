import { describe, expect, it } from 'vitest';
import { packModels, unpackModels } from '../../src/characters/pack';
import { bakeModels } from '../../src/characters/bakeAll';
import { useBaked } from '../../src/characters/models';
import { CATS } from '../../src/config/cats';
import { HUMANS, LOOKS } from '../../src/config/humans';
import { buildCat } from '../../src/cats/catRig';
import { buildHuman } from '../../src/humans/humanRig';
import type { BufferGeometry } from 'three';
import { gzipSync } from 'node:zlib';

/** Largest difference between two attributes. */
const gap = (a: BufferGeometry, b: BufferGeometry, k: string): number => { const x = a.attributes[k].array, y = b.attributes[k].array; expect(y.length, k).toBe(x.length); let m = 0; for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i] - y[i])); return m; };
const same = (a: BufferGeometry, b: BufferGeometry): void => {
  expect(Array.from(b.index!.array)).toEqual(Array.from(a.index!.array)); expect(gap(a, b, 'position')).toBeLessThan(5e-5); expect(gap(a, b, 'normal')).toBeLessThan(0.01); expect(gap(a, b, 'color')).toBeLessThan(0.012); expect(gap(a, b, 'fur')).toBeLessThan(0.01); expect(gap(a, b, 'skinWeight')).toBeLessThan(0.006); expect(gap(a, b, 'skinIndex')).toBe(0);
};
describe('models made ahead of time', () => {
  const live = { bella: buildCat(CATS.bella, 'whiteBlack').base, tomCalico: buildCat(CATS.tom, 'calico').base, fahim: buildHuman(HUMANS.fahim, LOOKS.olive), dhilah: buildHuman(HUMANS.dhilah, LOOKS.floral) };
  const file = bakeModels();
  it('look the same as the ones built in the browser, in every coat', () => {
    useBaked(unpackModels(file)); const t = performance.now(); const bella = buildCat(CATS.bella, 'whiteBlack').base, tom = buildCat(CATS.tom, 'calico').base, f = buildHuman(HUMANS.fahim, LOOKS.olive), d = buildHuman(HUMANS.dhilah, LOOKS.floral), ms = performance.now() - t; useBaked(null);
    same(live.bella, bella); same(live.fahim.body, f.body); same(live.fahim.shirt, f.shirt); same(live.dhilah.scarf!, d.scarf!); expect(f.scarf).toBeNull(); expect(gap(live.tomCalico, tom, 'position')).toBeLessThan(5e-5); expect(ms).toBeLessThan(250);
  });
  it('fall back to building when a model is not in the file', () => { useBaked(new Map()); expect(buildCat(CATS.simba, 'orangeWhite').base.attributes.position.count).toBeGreaterThan(3000); useBaked(null); });
  it('survive a damaged file', () => { expect(() => unpackModels(file.slice(0, 40))).toThrow(); expect(() => unpackModels(packModels({}))).not.toThrow(); });
  it('are small enough to download', () => { expect(gzipSync(file, { level: 9 }).length).toBeLessThan(1.3e6); });
});
