/** Text in the player's language. English is the key, so the code stays readable and a
 *  missing line simply shows in English. */
export type Lang = 'en' | 'ms';
export const LANGS: { id: Lang; name: string }[] = [{ id: 'en', name: 'English' }, { id: 'ms', name: 'Bahasa Melayu' }];
interface Book { exact: Record<string, string>; low: Map<string, string>; forms: { re: RegExp; names: string[]; to: string }[] }
let lang: Lang = 'en';
const books: Partial<Record<Lang, Book>> = {}, seen = new Map<string, string | null>();
/** Lines somebody has seen in English although another language is chosen. For tests. */
export const missing = new Set<string>();
export const setLang = (l: Lang): void => { lang = l; seen.clear(); if (typeof document !== 'undefined') document.documentElement.lang = l; };
export const getLang = (): Lang => lang;
export function addBook(l: Lang, exact: Record<string, string>): void {
  const forms = Object.keys(exact).filter((k) => k.includes('{')).sort((a, b) => b.replace(/\{\w+\}/g, '').length - a.replace(/\{\w+\}/g, '').length).map((k) => { const names: string[] = []; return { re: new RegExp(`^${k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\w+)\}/g, (_, n: string) => { names.push(n); return '(.+?)'; })}$`), names, to: exact[k] }; });
  books[l] = { exact, low: new Map(Object.entries(exact).map(([k, v]) => [k.toLowerCase(), v])), forms }; seen.clear();
}
/** Fetches the words for a language, then switches to it. English needs no file. */
export async function loadLang(l: Lang): Promise<void> { if (l === 'ms' && !books.ms) addBook('ms', (await import('./ms')).ms); setLang(l); }

/** Exact, then without capitals, then as a sentence with something filled in. */
function find(text: string): string | null {
  const b = books[lang]; if (!b) return null; const hit = b.exact[text]; if (hit !== undefined) return hit;
  const old = seen.get(text); if (old !== undefined) return old; let out: string | null = null; const low = b.low.get(text.toLowerCase());
  if (low !== undefined) out = text === text.toLowerCase() ? low.toLowerCase() : low;
  else for (const f of b.forms) { const m = f.re.exec(text); if (m) { out = f.names.reduce((s, n, i) => s.split(`{${n}}`).join(find(m[i + 1]) ?? m[i + 1]), f.to); break; } }
  if (seen.size > 3000) seen.clear(); seen.set(text, out); return out;
}
export const known = (text: string): boolean => find(text) !== null;
/** `{name}` in the text is replaced from `v`. Words in `v` are translated too. */
export function t(text: string, v?: Record<string, string | number>): string {
  let s = lang === 'en' ? text : find(text); if (s === null) { if (/[A-Za-z]{2}/.test(text)) missing.add(text); s = text; }
  if (v) for (const k in v) { const q = v[k]; s = s.split(`{${k}}`).join(typeof q === 'string' && lang !== 'en' ? find(q) ?? q : String(q)); }
  return s;
}
