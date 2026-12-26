export type QualityId = 'low' | 'medium' | 'high' | 'ultra';
export interface QualityPreset {
  name: string; note: string; dpr: number; shadows: boolean; shadowSize: number; furShells: number; ao: boolean; bloom: boolean; reflections: boolean; aniso: number; lampShadows: boolean; grass: number;
  /** How far away small objects are drawn, and physics steps per second. */
  far: number; physics: number;
  /** Samples per pixel for smooth edges, when screen effects are on. */ msaa: number;
  /** The sun's shadows are redrawn every this many frames. */ shadowEvery: number;
  /** Shadow edges: 1 plain, 2 soft, 3 softest. */ soft: 1 | 2 | 3;
  /** Rooms lit through their windows, clouds, and richer day colours. */ sky: boolean;
  /** Fine relief on every surface, and light through curtains, leaves and ears. */ detail: boolean;
  /** The garden: 0 round trees and plain water, 1 to 3 leaves, flowers, hills and mist. Only 3 mirrors the garden in the pond. */ garden: 0 | 1 | 2 | 3;
  /** Colour for each time of day and a light vignette; and, in photo mode only, a blurred background. */ grade: boolean; blur: boolean;
  /** Sunbeams through the windows: steps through each beam, 0 for none, and dust in it. */ shafts: number; motes: number;
}
export const QUALITY: Record<QualityId, QualityPreset> = {
  low: { name: 'Low', note: 'For weaker devices and older phones', dpr: 0.8, shadows: false, shadowSize: 512, furShells: 0, ao: false, bloom: false, reflections: false, aniso: 1, lampShadows: false, grass: 0, far: 6, physics: 40, msaa: 0, shadowEvery: 1, soft: 1, sky: false, detail: false, garden: 0, grade: false, blur: false, shafts: 0, motes: 0 },
  medium: { name: 'Medium', note: 'Balanced', dpr: 1, shadows: true, shadowSize: 1024, furShells: 6, ao: false, bloom: false, reflections: true, aniso: 2, lampShadows: false, grass: 3600, far: 9, physics: 60, msaa: 0, shadowEvery: 2, soft: 1, sky: true, detail: true, garden: 1, grade: false, blur: false, shafts: 0, motes: 0 },
  high: { name: 'High', note: 'Fluffier fur, softer shadows', dpr: 1.5, shadows: true, shadowSize: 2048, furShells: 14, ao: true, bloom: true, reflections: true, aniso: 8, lampShadows: false, grass: 11000, far: 14, physics: 60, msaa: 4, shadowEvery: 2, soft: 2, sky: true, detail: true, garden: 2, grade: true, blur: true, shafts: 5, motes: 60 },
  ultra: { name: 'Ultra', note: 'For strong desktop graphics cards', dpr: 2, shadows: true, shadowSize: 4096, furShells: 24, ao: true, bloom: true, reflections: true, aniso: 16, lampShadows: true, grass: 20000, far: 24, physics: 60, msaa: 8, shadowEvery: 1, soft: 3, sky: true, detail: true, garden: 3, grade: true, blur: true, shafts: 14, motes: 110 },
};
