/** The loading screen lives in index.html, so it is there before any code. Each paw print is
 *  a real step that has finished, not a guess. */
const SAY = ['Opening the front door', 'Waking the cats', 'Hiding the good vases', 'Watering the garden', 'Finding everybody', 'Letting the light in', 'Nearly there'];
let at = 0;
export function progress(part: number): void {
  const el = typeof document === 'undefined' ? null : document.getElementById('boot'); if (!el || part <= at) return; at = Math.min(1, part);
  el.setAttribute('aria-valuenow', String(Math.round(at * 100))); const paws = el.querySelectorAll('.trail svg'); paws.forEach((s, i) => s.classList.toggle('on', (i + 1) / paws.length <= at + 0.01));
  const p = el.querySelector('p'); if (p) p.textContent = SAY[Math.min(SAY.length - 1, Math.floor(at * SAY.length))];
}
export function opened(): void { const el = document.getElementById('boot'); if (!el) return; progress(1); el.classList.add('gone'); setTimeout(() => el.remove(), 400); }
export function bootFailed(text: string): void { const p = document.querySelector('#boot p'); if (p) p.textContent = text; }
