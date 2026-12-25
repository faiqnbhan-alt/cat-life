import { CHAOS, JUWAN } from '../config/balance';
import { HUMANS } from '../config/humans';
import { dist2, pick, type Human, type HumanTask, type World } from '../game/world';
import { CAT_IDS, type Mess, type Spot } from '../game/types';
import { assign } from './humanRunner';
import { scold, tidy } from './humanBrain';

/** Juwan's job: notice, despair, fetch the mop, walk over, clean, hunt the culprit,
 *  put the mop back, get on with life. Until it happens again. */
const closet = (w: World): Spot => w.spots.find((s) => s.kind === 'closet') as Spot;
const PRI = 40;

/** Notices anything in the same room or in sight. Messes others report arrive as `known`. */
function detect(w: World, h: Human): Mess | null {
  if (h.state === 'Sleep') return w.messes.find((m) => m.known && m.age > 20 && w.chaos > 55) ?? null;
  for (const m of w.messes) {
    if (m.known) continue;
    const d = dist2(m, h.pos), close = m.room === h.room && d < JUWAN.detectRange;
    if (close || (d < JUWAN.detectRange && w.col.canSee({ x: h.pos.x, y: 1.35, z: h.pos.z }, { x: m.x, y: m.y + 0.1, z: m.z }))) m.known = true;
  }
  // Old messes make themselves known. Everybody has a nose.
  for (const m of w.messes) if (!m.known && m.age > 45) m.known = true;
  return w.messes.filter((m) => m.known && w.nav.human.nearest(m.x, m.z, 1.4)).sort((a, b) => dist2(a, h.pos) - dist2(b, h.pos))[0] ?? null;
}
/** Returns true when Juwan is on the job this frame. */
export function juwanWork(w: World, h: Human): boolean {
  if (h.task && h.task.pri >= PRI) return h.task.kind.startsWith('j.');
  if (!w.cooled(h, 'job')) return false;
  const m = detect(w, h);
  if (!m) return h.carry === 'mop' && (!h.task || h.task.pri < PRI - 5) ? assign(w, h, putBack(w, h), true) : false;
  w.setCool(h, 'job', 1);
  if (h.carry === 'mop') return assign(w, h, goClean(w, h, m), true);
  const dramatic = w.chaos > 45 || w.messes.length > 2 || Math.random() < 0.5;
  return assign(w, h, {
    kind: 'j.react', state: 'React', anim: dramatic ? 'despair' : 'react', pri: PRI, dur: dramatic ? 2.8 : 1.6, look: () => m,
    start: () => { w.line(h, 'mess', 'shock', 3); if (dramatic) w.bus.emit('funnyEvent', { id: 'D', title: 'Juwan has found something', text: 'He is taking it about as well as you would expect.' }); },
    next: () => fetchMop(w, h),
  }, true);
}
function fetchMop(w: World, h: Human): HumanTask {
  const s = closet(w);
  return { kind: 'j.fetch', state: 'Interact', anim: 'interact', pri: PRI, at: s.humanApproach, yaw: s.yaw, run: w.chaos > CHAOS.alertAt, dur: 1.2, end: (d) => { if (d) { h.carry = 'mop'; w.bus.emit('sound', { name: 'clunk', pos: s.pos }); } }, next: () => nextMess(w, h) };
}
function nextMess(w: World, h: Human): HumanTask | null {
  const m = detect(w, h);
  return m ? goClean(w, h, m) : putBack(w, h);
}
function goClean(w: World, h: Human, m: Mess): HumanTask {
  const total = JUWAN.cleanSeconds[m.type]; let snd = 0;
  return {
    kind: 'j.clean', state: 'Clean', anim: 'clean', pri: PRI, track: () => w.nav.human.nearest(m.x, m.z, 1.5) ?? h.pos, reach: 0.42, dur: 60, carry: 'mop', look: () => m,
    start: () => { h.cleaning = m.id; w.setCool(h, 'interrupted', -1); },
    tick: (dt) => {
      if (!w.messes.includes(m)) return true;
      h.cleaning = m.id;
      const pest = CAT_IDS.map((i) => w.cats[i]).find((c) => dist2(c.pos, m) < 0.42 && c.pos.y < m.y + 0.3 && c.state !== 'Walk' && c.state !== 'Run' && c.state !== 'Follow' && c.action?.kind !== 'bury');
      if (pest && w.cooled(h, 'shoo')) { w.setCool(h, 'shoo', 9); h.cool.interrupted = w.clock + JUWAN.interruptSeconds; w.line(h, 'interrupt', 'cross'); w.bus.emit('funnyEvent', { id: 'F', title: 'Excuse me, that is my mess', text: 'Someone is sitting exactly where Juwan needs to mop.' }); }
      if (!w.cooled(h, 'interrupted')) { h.anim = 'scold'; return false; }
      h.anim = 'clean'; m.progress = Math.min(1, m.progress + dt / total);
      if ((snd -= dt) <= 0) { snd = 0.55; w.bus.emit('sound', { name: 'swish', pos: h.pos }); }
      return m.progress >= 1;
    },
    end: (d) => {
      h.cleaning = null; if (!d || !w.messes.includes(m)) return;
      w.removeMess(m, 'juwan', false); h.cleaned++; w.bus.emit('sound', { name: 'sparkle', pos: h.pos });
      if (Math.random() < 0.4) w.line(h, 'proud', 'happy');
      h.cool.culprit = m.by ? w.clock + 12 : 0; h.cool.culpritId = m.by ? CAT_IDS.indexOf(m.by) : -1;
      if (m.room === 'living' && !w.messes.some((q) => q.room === 'living')) h.cool.finishedLiving = w.clock;
    },
    next: () => { const n = detect(w, h); if (n) return goClean(w, h, n); return findCulprit(w, h) ?? putBack(w, h); },
  };
}
/** The mop is still in his hand and he has questions. */
function findCulprit(w: World, h: Human): HumanTask | null {
  const i = h.cool.culpritId ?? -1; if (i < 0 || (h.cool.culprit ?? 0) < w.clock) return null;
  h.cool.culpritId = -1; const c = w.cats[CAT_IDS[i]];
  if (c.hidden || dist2(c.pos, h.pos) > 9 || c.pos.y > 1) {
    return { kind: 'j.search', state: 'Search', anim: 'search', pri: PRI, dur: 2.4, start: () => w.line(h, 'search', 'cross'), next: () => putBack(w, h) };
  }
  const t = scold(w, h, c);
  return { ...t, kind: 'j.scold', pri: PRI, start: () => { t.start?.(); if (w.humanSees(h, c, 9, 3)) w.line(h, pick(['scold', 'found']), 'cross'); }, next: () => putBack(w, h) };
}
function putBack(w: World, h: Human): HumanTask {
  const s = closet(w);
  return {
    kind: 'j.return', state: 'Interact', anim: 'interact', pri: PRI - 5, at: s.humanApproach, yaw: s.yaw, dur: 1, carry: 'mop',
    end: (d) => { if (d) { h.carry = null; w.bus.emit('sound', { name: 'clunk', pos: s.pos }); } },
    next: () => { if (Math.random() < HUMANS.juwan.traits.dramatic * 0.2) w.line(h, 'chat'); return Math.random() < 0.4 ? tidy(w, h) : null; },
  };
}
