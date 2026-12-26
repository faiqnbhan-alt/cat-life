/** Text in the player's language. English is the key, so the code stays readable and a
 *  missing line simply shows in English. */
export type Lang = 'en' | 'ms';
let lang: Lang = 'en';
const books: Partial<Record<Lang, Record<string, string>>> = {};
export const setLang = (l: Lang): void => { lang = l; if (typeof document !== 'undefined') document.documentElement.lang = l; };
export const getLang = (): Lang => lang;
export const addBook = (l: Lang, book: Record<string, string>): void => { books[l] = { ...books[l], ...book }; };
/** `{name}` in the text is replaced from `v`. */
export function t(text: string, v?: Record<string, string | number>): string {
  let s = books[lang]?.[text] ?? text;
  if (v) for (const k in v) s = s.split(`{${k}}`).join(String(v[k]));
  return s;
}
