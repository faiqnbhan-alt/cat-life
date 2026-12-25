import { count, size, type MissionState, type Progress } from '../progression/progress';

/** Optional goals. New ones arrive with each in-game day and week. Nothing is lost by
 *  ignoring them: no streaks, no timers tied to the real world. */
export interface Mission { id: string; title: string; goal: number; value: (p: Progress) => number; exp: number; minLevel?: number }
const c = (k: string) => (p: Progress): number => count(p, k);
export const DAILY: Mission[] = [
  { id: 'dScratch', title: 'Scratch three objects', goal: 3, value: c('scratch'), exp: 20 },
  { id: 'dSleepBed', title: 'Sleep in a bedroom', goal: 1, value: c('sleepBedroom'), exp: 20 },
  { id: 'dToy', title: 'Play with a toy', goal: 1, value: c('playToy'), exp: 15 },
  { id: 'dFahim', title: 'Interact with Fahim', goal: 1, value: c('human.fahim'), exp: 15 },
  { id: 'dDhilah', title: 'Interact with Dhilah', goal: 1, value: c('human.dhilah'), exp: 15 },
  { id: 'dJuwan', title: 'Make Juwan clean a mess', goal: 1, value: c('juwanCleaned'), exp: 25 },
  { id: 'dKitchen', title: 'Explore the kitchen', goal: 1, value: c('visit.kitchen'), exp: 15 },
  { id: 'dKnock', title: 'Knock four things over', goal: 4, value: c('knock'), exp: 20 },
  { id: 'dHide', title: 'Hide in two places', goal: 2, value: c('hide'), exp: 20 },
  { id: 'dGroom', title: 'Groom yourself or a friend', goal: 1, value: c('groom'), exp: 15 },
  { id: 'dWindow', title: 'Visit the garden', goal: 1, value: c('visit.garden'), exp: 15 },
  { id: 'dCats', title: 'Spend time with another cat', goal: 2, value: c('catSocial'), exp: 20 },
];
export const WEEKLY: Mission[] = [
  { id: 'wHide', title: 'Win five hide-and-seek games', goal: 5, value: c('hideWins'), exp: 50 },
  { id: 'wSpots', title: 'Hide in ten different places', goal: 10, value: (p) => size(p, 'weekSpots'), exp: 50 },
  { id: 'wAch', title: 'Unlock three achievements', goal: 3, value: c('achievements'), exp: 50 },
  { id: 'wActs', title: 'Complete ten cat activities', goal: 10, value: c('activities'), exp: 50 },
  { id: 'wRooms', title: 'Visit every kind of room', goal: 11, value: (p) => size(p, 'weekRooms'), exp: 50 },
  { id: 'wMop', title: 'Play with Juwan’s mop three times', goal: 3, value: c('mop'), exp: 50 },
];
export const MISSION_BY_ID = Object.fromEntries([...DAILY, ...WEEKLY].map((m) => [m.id, m])) as Record<string, Mission>;

const start = (p: Progress, m: Mission): MissionState => ({ id: m.id, base: m.id === 'wRooms' || m.id === 'wSpots' ? 0 : m.value(p), progress: 0, done: false, extra: [] });
const sample = (list: Mission[], n: number, not: string[] = []): Mission[] => list.filter((m) => !not.includes(m.id)).map((m) => [Math.random(), m] as const).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]);

export function refreshMissions(p: Progress, day: number): boolean {
  let changed = false; const week = Math.floor((day - 1) / 7) + 1;
  if (p.missionDay !== day || !p.daily.length) { p.daily = sample(DAILY, 3, p.daily.map((m) => m.id)).map((m) => start(p, m)); p.missionDay = day; changed = true; }
  if (p.missionWeek !== week || !p.weekly.length) { p.sets.weekRooms = []; p.sets.weekSpots = []; p.weekly = sample(WEEKLY, 2, p.weekly.map((m) => m.id)).map((m) => start(p, m)); p.missionWeek = week; changed = true; }
  return changed;
}
/** Swap a mission you do not fancy. Always free. */
export function swapMission(p: Progress, id: string): void {
  for (const [key, list] of [['daily', DAILY], ['weekly', WEEKLY]] as const) {
    const i = p[key].findIndex((m) => m.id === id && !m.done); if (i < 0) continue;
    const n = sample(list, 1, p[key].map((m) => m.id))[0]; if (n) p[key][i] = start(p, n);
  }
}
export function checkMissions(p: Progress): Mission[] {
  const done: Mission[] = [];
  for (const m of [...p.daily, ...p.weekly]) {
    if (m.done) continue; const def = MISSION_BY_ID[m.id]; if (!def) continue;
    m.progress = Math.max(0, Math.min(def.goal, def.value(p) - m.base));
    if (m.progress >= def.goal) { m.done = true; done.push(def); }
  }
  return done;
}
