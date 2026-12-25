export type QualityId = 'low' | 'medium' | 'high' | 'ultra';
export interface QualityPreset {
  name: string; note: string; dpr: number; shadows: boolean; shadowSize: number; furShells: number; ao: boolean; bloom: boolean; reflections: boolean; aniso: number; lampShadows: boolean; grass: number;
  /** How far away small objects are drawn, and physics steps per second. */
  far: number; physics: number;
}
export const QUALITY: Record<QualityId, QualityPreset> = {
  low: { name: 'Low', note: 'For weaker devices and older phones', dpr: 0.8, shadows: false, shadowSize: 512, furShells: 0, ao: false, bloom: false, reflections: false, aniso: 1, lampShadows: false, grass: 0, far: 6, physics: 40 },
  medium: { name: 'Medium', note: 'Balanced', dpr: 1, shadows: true, shadowSize: 1024, furShells: 6, ao: false, bloom: false, reflections: true, aniso: 2, lampShadows: false, grass: 1500, far: 9, physics: 60 },
  high: { name: 'High', note: 'Fluffier fur, softer shadows', dpr: 1.5, shadows: true, shadowSize: 2048, furShells: 14, ao: true, bloom: false, reflections: true, aniso: 8, lampShadows: false, grass: 5000, far: 14, physics: 60 },
  ultra: { name: 'Ultra', note: 'For strong desktop graphics cards', dpr: 2, shadows: true, shadowSize: 4096, furShells: 24, ao: true, bloom: true, reflections: true, aniso: 16, lampShadows: true, grass: 10000, far: 24, physics: 60 },
};
