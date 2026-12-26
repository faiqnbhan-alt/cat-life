import { addAfterEffect } from '@react-three/fiber';
import { tint } from '../game/photo';

/** Copies the game picture right after it was drawn. Later in the same frame it is gone. */
export function grab(): Promise<HTMLCanvasElement | null> {
  return new Promise((done) => {
    const from = document.querySelector<HTMLCanvasElement>('.stage canvas'); if (!from) { done(null); return; }
    const off = addAfterEffect(() => { off(); const c = document.createElement('canvas'); c.width = from.width; c.height = from.height; c.getContext('2d')?.drawImage(from, 0, 0); done(c); });
  });
}
/** Film, frame and caption, in the same proportions as the live preview. */
export function develop(c: HTMLCanvasElement, matrix: readonly number[], frame: boolean, text: string): void {
  const g = c.getContext('2d'); if (!g) return; const { width: w, height: h } = c, d = g.getImageData(0, 0, w, h); tint(d.data, matrix); g.putImageData(d, 0, 0); if (!frame) return;
  const e = Math.min(w, h) * 0.03, b = e * 3.6; g.fillStyle = '#fbf8ef'; g.fillRect(0, 0, w, e); g.fillRect(0, 0, e, h); g.fillRect(w - e, 0, e, h); g.fillRect(0, h - b, w, b);
  g.fillStyle = '#1c3a42'; g.textBaseline = 'middle'; const y = h - b / 2; const css = getComputedStyle(document.documentElement), body = css.getPropertyValue('--body'), display = css.getPropertyValue('--display'); g.font = `${e * 1.5}px ${display}`; const logo = g.measureText('Cat Life').width; g.textAlign = 'right'; g.fillText('Cat Life', w - e * 1.6, y);
  g.textAlign = 'left'; let s = e * 1.15; do { g.font = `500 ${s}px ${body}`; s *= 0.94; } while (g.measureText(text).width > w - logo - e * 5 && s > 6); g.fillText(text, e * 1.6, y);
}
/** Shares on phones, which have no obvious downloads folder, and downloads everywhere else. */
export async function keep(c: HTMLCanvasElement, name: string, share: boolean): Promise<'shared' | 'saved' | 'cancelled' | 'failed'> {
  const blob = await new Promise<Blob | null>((r) => { c.toBlob(r, 'image/jpeg', 0.93); }); if (!blob) return 'failed';
  if (share && navigator.canShare) { const files = [new File([blob], name, { type: blob.type })]; if (navigator.canShare({ files })) try { await navigator.share({ files }); return 'shared'; } catch (e) { if ((e as Error).name === 'AbortError') return 'cancelled'; } }
  const a = document.createElement('a'), url = URL.createObjectURL(blob); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 20000); return 'saved';
}
