import { NEEDS } from '../config/balance';
import { PROPS } from '../config/props';
import { COATS } from '../config/cats';
import { LOOKS } from '../config/humans';
import { newProgress, type Progress } from '../progression/progress';
import { placeToy } from '../progression/wire';
import { markAt, type PropState, type Scar, type World } from '../game/world';
import { CAT_IDS, HUMAN_IDS, NEED_IDS, type CatId, type Mess, type V3 } from '../game/types';

export const SAVE_VERSION = 1;
export type SlotId = 'auto' | 'slot1' | 'slot2' | 'slot3';
export const SLOTS: SlotId[] = ['auto', 'slot1', 'slot2', 'slot3'];
export interface SaveData {
  v: number; savedAt: number; player: CatId; minutes: number; chaos: number;
  cats: Record<CatId, { needs: Record<string, number>; rel: Record<string, number>; stats: Record<string, number>; pos: V3 }>;
  bowls: Record<string, number>; props: Record<string, [string, number, number, number]>; messes: Mess[]; damage: Record<string, number>; scars: World['scars']; cleaned: number; progress: Progress; sum: string;
}
/** Small checksum so a half-written save is noticed. */
function checksum(d: Omit<SaveData, 'sum'>): string { const s = JSON.stringify(d); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }

export function serialize(w: World): SaveData {
  const cats = Object.fromEntries(CAT_IDS.map((id) => { const c = w.cats[id]; const n = w.nav.cat.nearest(c.pos.x, c.pos.z); return [id, { needs: { ...c.needs }, rel: { ...c.rel }, stats: { ...c.stats }, pos: n ? { x: n.x, y: 0, z: n.z } : { x: -3, y: 0, z: 3 } }]; })) as unknown as SaveData['cats'];
  const props: SaveData['props'] = {}; for (const p of w.props.values()) if (p.status !== 'home') props[p.id] = [p.status === 'carried' ? 'displaced' : p.status, p.pos.x, p.pos.y, p.pos.z];
  const d: Omit<SaveData, 'sum'> = JSON.parse(JSON.stringify({ v: SAVE_VERSION, savedAt: Date.now(), player: w.player, minutes: w.minutes, chaos: w.chaos, cats, bowls: Object.fromEntries(w.bowls.map((b) => [b.id, b.level])), props, messes: w.messes, damage: w.damage, scars: w.scars, cleaned: w.humans.juwan.cleaned, progress: w.progress }));
  return { ...d, sum: checksum(d) };
}
const num = (v: unknown, d: number, lo = -1e9, hi = 1e9): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Returns a clean save, or null when it cannot be trusted. */
export function validate(raw: unknown): SaveData | null {
  if (!isObj(raw) || raw.v !== SAVE_VERSION || !isObj(raw.cats) || !isObj(raw.progress)) return null;
  const { sum, ...rest } = raw as unknown as SaveData; if (sum !== checksum(rest)) return null;
  const d = raw as unknown as SaveData; if (!CAT_IDS.includes(d.player)) d.player = 'bella';
  for (const id of CAT_IDS) { const c = d.cats[id]; if (!isObj(c) || !isObj(c.needs)) return null; for (const n of NEED_IDS) c.needs[n] = num(c.needs[n], 70, 0, NEEDS[n].max); for (const h of HUMAN_IDS) c.rel[h] = num(c.rel?.[h], 50, 0, 100); }
  d.minutes = num(d.minutes, 480, 0); d.chaos = num(d.chaos, 0, 0, 100); d.messes = Array.isArray(d.messes) ? d.messes.filter((m) => isObj(m) && Number.isFinite(m.x) && Number.isFinite(m.z)).slice(0, 24) : [];
  const p = { ...newProgress(), ...d.progress }; p.level = Math.round(num(p.level, 1, 1, 99)); p.exp = num(p.exp, 0, 0);
  for (const id of CAT_IDS) if (p.coats[id] && !COATS[p.coats[id]]) delete p.coats[id]; for (const id of HUMAN_IDS) if (p.looks[id] && !LOOKS[p.looks[id]]) delete p.looks[id]; d.progress = p; return d;
}
// The house can change between versions of the game. Whatever a save remembers by position is
// moved to where it belongs now, so nothing floats, falls and smashes, or is out of reach.
/** Whether something still lies on a surface here. */
function lies(w: World, p: PropState, x: number, y: number, z: number): boolean { const s = PROPS[p.type], low = y - (s.shape === 'ball' ? s.size[0] : s.size[1]); return low - w.col.ground(x, z, 0.03, low + 0.1) < 0.15; }
function marks(w: World, f: string, list: Scar[]): Scar[] { const at = w.spots.filter((s) => s.kind === 'scratch' && s.furniture === f); return at.length ? list.map((m) => (at.some((s) => Math.hypot(s.pos.x - m.x, s.pos.z - m.z) < 0.3) ? { ...m } : markAt(at[0]))) : []; }
function reachable(w: World, m: Mess): Mess { const n = w.nav.human.nearest(m.x, m.z); return n && Math.hypot(n.x - m.x, n.z - m.z) > 0.3 ? { ...m, x: n.x, z: n.z } : { ...m }; }
export function restore(w: World, d: SaveData): void {
  w.resetLife(); w.player = d.player; w.minutes = d.minutes; w.chaos = d.chaos; w.progress = JSON.parse(JSON.stringify(d.progress));
  for (const id of CAT_IDS) { const s = d.cats[id], c = w.cats[id]; Object.assign(c.needs, s.needs); Object.assign(c.rel, s.rel); c.stats = { ...s.stats }; const n = w.nav.cat.nearest(num(s.pos?.x, -3), num(s.pos?.z, 3)); if (n) c.pos = { x: n.x, y: 0, z: n.z }; }
  for (const b of w.bowls) b.level = num(d.bowls?.[b.id], b.level, 0, 100);
  for (const t of w.progress.toysOut) if (PROPS[t]) placeToy(w, t);
  for (const [id, v] of Object.entries(d.props ?? {})) { const p = w.props.get(id); if (!p) continue; const [st, x, y, z] = v; if (st === 'broken' || st === 'gone') { p.status = st; p.pos = { x, y, z }; p.respawnAt = 20; } else { if (!lies(w, p, num(x, p.home.x), num(y, 0.2), num(z, p.home.z))) continue; p.status = 'displaced'; p.pos = { x: num(x, p.home.x), y: num(y, 0.2) + 0.02, z: num(z, p.home.z) }; p.counted = true; } p.reset = true; }
  w.messes = d.messes.map((m) => ({ ...reachable(w, m), known: false, progress: num(m.progress, 0, 0, 0.99) })); w.damage = { ...d.damage }; w.scars = Object.fromEntries(Object.entries(d.scars ?? {}).map(([f, l]) => [f, marks(w, f, l)])); w.humans.juwan.cleaned = num(d.cleaned, 0, 0);
}

// ---- Storage: IndexedDB first, localStorage if the browser refuses -------
const DB = 'cat-life', STORE = 'saves';
function open(): Promise<IDBDatabase> { return new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); }); }
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> { const db = await open(); try { return await new Promise<T>((ok, no) => { const t = db.transaction(STORE, mode), r = fn(t.objectStore(STORE)); t.oncomplete = () => ok(r.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); } finally { db.close(); } }
async function read(k: string): Promise<unknown> { try { return await tx('readonly', (s) => s.get(k) as IDBRequest<unknown>); } catch { const v = localStorage.getItem(`${DB}.${k}`); return v ? JSON.parse(v) : undefined; } }
async function write(k: string, v: unknown): Promise<void> { try { await tx('readwrite', (s) => s.put(v, k)); } catch { localStorage.setItem(`${DB}.${k}`, JSON.stringify(v)); } }

/** Keeps the previous good copy beside the new one. */
export async function saveTo(slot: SlotId, w: World): Promise<SaveData> { const d = serialize(w), old = validate(await read(slot)); if (old) await write(`${slot}.bak`, old); await write(slot, d); return d; }
export async function loadFrom(slot: SlotId): Promise<{ data: SaveData; recovered: boolean } | null> { const a = validate(await read(slot)); if (a) return { data: a, recovered: false }; const b = validate(await read(`${slot}.bak`)); return b ? { data: b, recovered: true } : null; }
export async function listSaves(): Promise<Record<SlotId, SaveData | null>> { const out = {} as Record<SlotId, SaveData | null>; for (const s of SLOTS) out[s] = (await loadFrom(s))?.data ?? null; return out; }
export async function latestSlot(): Promise<SlotId | null> { const l = await listSaves(); return SLOTS.filter((s) => l[s]).sort((a, b) => (l[b]?.savedAt ?? 0) - (l[a]?.savedAt ?? 0))[0] ?? null; }
