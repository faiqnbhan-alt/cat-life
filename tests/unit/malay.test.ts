import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { createWorld, run } from './helpers';
import { addBook, known, missing, setLang, t } from '../../src/i18n';
import { ms } from '../../src/i18n/ms';
import { ACHIEVEMENTS } from '../../src/achievements/achievements';
import { NEEDS } from '../../src/config/balance';
import { CATS, COATS } from '../../src/config/cats';
import { HUMANS, LOOKS } from '../../src/config/humans';
import { KEYS } from '../../src/config/keys';
import { PROPS } from '../../src/config/props';
import { QUALITY } from '../../src/config/quality';
import { GAPS, HIGH, SKILLS } from '../../src/config/skills';
import { COLLECTIBLES, ROOMS } from '../../src/environment/layout';
import { HELP } from '../../src/game/care';
import { PAD_NAMES } from '../../src/game/gamepad';
import { FILMS, SUBJECTS } from '../../src/game/photo';
import { fireEvent, RANDOM_EVENTS } from '../../src/game/randomEvents';
import { STEPS } from '../../src/game/tutorial';
import { interactions } from '../../src/interactions/prompts';
import { ITEMS } from '../../src/inventory/items';
import { DAILY, WEEKLY } from '../../src/missions/missions';
import { STORIES } from '../../src/missions/stories';
import { startHideSeek } from '../../src/ai/hideSeek';
import { CAT_IDS, HUMAN_IDS } from '../../src/game/types';

beforeAll(() => { addBook('ms', ms); setLang('ms'); }); afterAll(() => setLang('en'));
const none = (list: string[]): void => expect([...new Set(list)].filter((s) => s && !known(s))).toEqual([]);

describe('the lookup', () => {
  it('translates a whole sentence', () => { expect(t('Settings')).toBe('Tetapan'); });
  it('fills in names and translates the things inside', () => { expect(t('{cat} in the {room}, day {n}', { cat: 'Bella', room: 'kitchen', n: 2 })).toBe('Bella di dapur, hari 2'); });
  it('recognises a sentence the game has already put together', () => { expect(t('Unlocked: Red collar')).toBe(`Dibuka: ${t('Red collar')}`); expect(t('Knock the vase')).toBe(`Jatuhkan ${t('vase')}`); expect(t('Rub against Dhilah')).toContain('Dhilah'); });
  it('finds a name written without its capital', () => { expect(t('tv box')).toBe(t('TV box').toLowerCase()); });
  it('leaves English alone, and shows English when a line is missing', () => { setLang('en'); expect(t('Knock the vase')).toBe('Knock the vase'); setLang('ms'); expect(t('Zzyzx road')).toBe('Zzyzx road'); expect(missing.has('Zzyzx road')).toBe(true); missing.clear(); });
  it('keeps every blank', () => { for (const [k, v] of Object.entries(ms)) expect((v.match(/\{\w+\}/g) ?? []).sort(), k).toEqual((k.match(/\{\w+\}/g) ?? []).sort()); });
});
describe('everything has a Malay line', () => {
  it('achievements, items and missions', () => none([...ACHIEVEMENTS.flatMap((a) => [a.title, a.text]), ...ITEMS.flatMap((i) => [i.name, i.from, i.note]), ...[...DAILY, ...WEEKLY].map((m) => m.title)]));
  it('cats, people and what they say', () => none([...Object.values(CATS).flatMap((c) => [c.tagline, ...c.likes, ...Object.keys(c.traits)]), ...Object.values(COATS).map((c) => c.name), ...Object.values(LOOKS).map((l) => l.name), ...Object.values(HUMANS).flatMap((h) => [h.tagline, ...Object.values(h.lines).flat()])]));
  it('rooms, furniture and objects', () => none([...ROOMS.map((r) => r.name), ...COLLECTIBLES.map((c) => c.hint), ...Object.values(PROPS).map((p) => p.name), ...createWorld().spots.map((s) => s.label)]));
  it('needs, keys, quality and photos', () => none([...Object.values(NEEDS).flatMap((n) => [n.label, n.recovery]), ...Object.values(HELP).flatMap((h) => [h.low, h.urgent, h.find]), ...KEYS.flatMap((k) => [k.key, k.text]), ...Object.values(PAD_NAMES), ...Object.values(QUALITY).flatMap((q) => [q.name, q.note]), ...FILMS.map((f) => f.name), ...SUBJECTS.map((s) => s.text)]));
  it('tutorial, skills and stories', () => none([...STEPS.flatMap((s) => [s.title, s.touch, s.help, ...s.keys]), ...Object.values(SKILLS).flatMap((s) => [s.name, s.text]), ...GAPS.map((g) => g.name), ...HIGH.map((h) => h.name), ...STORIES.flatMap((s) => [s.title, s.memory, ...s.steps.flatMap((q) => [q.text, q.reply ?? ''])])]));
});
describe('nothing slips through in play', () => {
  it('covers whatever the house says and shows in a busy hour', () => {
    const w = createWorld(), heard: string[] = []; w.controlled = true; w.bus.on('notice', (e) => heard.push(e.text)); w.bus.on('funnyEvent', (e) => heard.push(e.title, e.text)); w.bus.on('exp', (e) => heard.push(e.reason)); w.bus.on('missionDone', (e) => heard.push(e.title));
    let n = 0; const look = (): void => { if (++n % 6) return; for (const h of HUMAN_IDS) { const s = w.humans[h].say; if (s) heard.push(s.text); } heard.push(w.hs.hint); for (const p of interactions(w)) heard.push(p.label); };
    for (const e of RANDOM_EVENTS) { fireEvent(w, e.id); run(w, 6, look); }
    for (let k = 0; k < 24; k++) { const c = w.cats[CAT_IDS[k % 3]]; w.player = c.id; const s = w.spots.filter((q) => q.catApproach)[(k * 37) % w.spots.filter((q) => q.catApproach).length]; c.action = null; c.arcs = []; c.pos = { x: s.catApproach!.x, y: 0, z: s.catApproach!.z }; for (const m of c.needs ? Object.keys(c.needs) : []) c.needs[m as 'hunger'] = 15 + ((k * 31) % 70); run(w, 4, look); }
    startHideSeek(w, 'juwan'); run(w, 60, look); none(heard);
  });
  // Reads the source, so a new line of English cannot be forgotten.
  it('has every text on screen go through the translator', () => {
    const files = fs.readdirSync('src/ui').filter((f) => f.endsWith('.tsx')).map((f) => path.join('src/ui', f)), raw: string[] = [], keys: string[] = []; const free = /^(Cat Life|EXP|FPS|[^A-Za-z]*)$/;
    for (const f of [...files, 'src/App.tsx', 'src/start.tsx', 'src/game/input.ts', 'src/game/store.ts', 'src/ui/boot.ts']) {
      const s = ts.createSourceFile(f, fs.readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
      const lits = (n: ts.Node): string[] => (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) ? [n.text] : ts.isConditionalExpression(n) ? [...lits(n.whenTrue), ...lits(n.whenFalse)] : ts.isParenthesizedExpression(n) ? lits(n.expression) : []);
      const visit = (n: ts.Node): void => {
        if (ts.isJsxText(n) && !free.test(n.text.trim())) raw.push(`${f}: ${n.text.trim()}`);
        if (ts.isJsxAttribute(n) && ['title', 'aria-label', 'alt', 'label', 'note', 'placeholder'].includes(n.name.getText()) && n.initializer && ts.isStringLiteral(n.initializer) && n.initializer.text) raw.push(`${f}: ${n.name.getText()}="${n.initializer.text}"`);
        if (ts.isJsxExpression(n) && n.expression && !ts.isJsxAttribute(n.parent)) for (const l of lits(n.expression)) if (!free.test(l.trim())) raw.push(`${f}: {'${l}'}`);
        if (ts.isCallExpression(n) && n.expression.getText() === 't' && n.arguments[0]) keys.push(...lits(n.arguments[0]));
        ts.forEachChild(n, visit);
      }; visit(s);
    }
    expect(raw).toEqual([]); none(keys);
  });
});
