import { NEEDS } from '../config/balance';
import { CATS } from '../config/cats';
import { PROPS } from '../config/props';
import { t } from '../i18n';
import { guideTo } from './guide';
import { clamp, dist2, type Cat, type World } from './world';
import { HUMAN_IDS, NEED_IDS, type NeedId, type Spot, type V3 } from './types';

/** What a cat's needs change. Everything here is a nudge: a neglected cat is slower and
 *  sulkier, a well kept one learns faster, and nothing is ever lost for good. */
export const CARE = { good: 50, bonus: 1.25, forgive: 14, again: 45 };

const urgent = (c: Cat, n: NeedId): boolean => c.needs[n] <= NEEDS[n].urgent;
export function speedFactor(c: Cat): number { return (c.needs.energy < 12 ? 0.8 : 1) * (urgent(c, 'hunger') || urgent(c, 'thirst') ? 0.92 : 1) * (urgent(c, 'happiness') ? 0.9 : 1); }
/** 0 when content, 1 when thoroughly fed up. Shows as a low head and a low tail. */
export const sadness = (c: Cat): number => clamp((NEEDS.happiness.urgent + 6 - c.needs.happiness) / 14, 0, 1);
/** Every need is good, so the cat pays attention and earns more. */
export const thriving = (c: Cat): boolean => NEED_IDS.every((n) => c.needs[n] >= CARE.good);
/** People stroke a grubby cat with two fingers. */
export const strokeFactor = (c: Cat): number => (urgent(c, 'hygiene') ? 0.4 : 1);
export const worstNeed = (c: Cat): NeedId => [...NEED_IDS].sort((a, b) => c.needs[a] - NEEDS[a].low - (c.needs[b] - NEEDS[b].low))[0];

/** `low` and `urgent` describe the cat, `find` is what the paw prints will do about it. */
export const HELP: Record<NeedId, { low: string; urgent: string; find: string }> = {
  hunger: { low: 'Hungry', urgent: 'Very hungry', find: 'Find food' },
  thirst: { low: 'Thirsty', urgent: 'Very thirsty', find: 'Find water' },
  energy: { low: 'Tired', urgent: 'Worn out', find: 'Find a bed' },
  hygiene: { low: 'Scruffy', urgent: 'Filthy', find: 'Wash now' },
  toilet: { low: 'Needs to go', urgent: 'Really needs to go', find: 'Find a litter box' },
  happiness: { low: 'Bored', urgent: 'Miserable', find: 'Find a toy' },
  affection: { low: 'Lonely', urgent: 'Very lonely', find: 'Find a friend' },
};
const SAY: Record<NeedId, [string, string]> = {
  hunger: ['{cat} is getting hungry', '{cat} is very hungry'], thirst: ['{cat} is getting thirsty', '{cat} is very thirsty'], energy: ['{cat} is getting tired', '{cat} is worn out'],
  hygiene: ['{cat} could do with a wash', '{cat} is filthy'], toilet: ['{cat} needs the litter box', '{cat} really needs the litter box'], happiness: ['{cat} is getting bored', '{cat} is miserable'], affection: ['{cat} is feeling lonely', '{cat} misses everybody'],
};
const ICON: Record<NeedId, string> = { hunger: 'fish', thirst: 'drop', energy: 'zzz', hygiene: 'comb', toilet: 'litter', happiness: 'smile', affection: 'heart' };

export interface Way { at: V3; spot?: Spot; who?: { pos: V3 }; id?: string }
/** The nearest place, thing or friend that helps. Null when the cat can see to it on the spot. */
export function wayTo(w: World, n: NeedId): Way | null {
  const c = w.cat, spot = (list: Spot[], cost = (_: Spot): number => 0): Way | null => { const s = list.filter((q) => q.catApproach && !w.spotTaken(q, c.id)).sort((a, b) => dist2(a.pos, c.pos) + cost(a) - dist2(b.pos, c.pos) - cost(b))[0]; return s ? { at: s.pos, spot: s } : null; };
  const bowls = (kind: 'food' | 'water'): Spot[] => { const all = w.bowls.filter((b) => b.kind === kind), full = all.filter((b) => b.level > 5); return (full.length ? full : all).map((b) => b.spot); };
  switch (n) {
    case 'hunger': return spot(bowls('food'));
    case 'thirst': return spot(bowls('water'), (s) => (s.pos.y > 0.4 ? 3 : 0));
    case 'toilet': return spot(w.spots.filter((s) => s.kind === 'litter'));
    case 'energy': return spot(w.spots.filter((s) => s.kind === 'sleep'), (s) => 3 * (1 - (s.comfort ?? 0.5)));
    case 'hygiene': return null;
    case 'happiness': {
      const toy = [...w.props.values()].filter((p) => PROPS[p.type].toy && p.pos.y < 0.25 && (p.status === 'home' || p.status === 'displaced') && w.nav.cat.nearest(p.pos.x, p.pos.z, 0.5)).sort((a, b) => dist2(a.pos, c.pos) - dist2(b.pos, c.pos))[0];
      return toy ? { at: toy.pos, id: toy.id } : spot(w.spots.filter((s) => s.kind === 'scratch'));
    }
    case 'affection': {
      const h = HUMAN_IDS.map((i) => w.humans[i]).filter((x) => x.state !== 'Sleep').sort((a, b) => dist2(a.pos, c.pos) - dist2(b.pos, c.pos))[0] ?? Object.values(w.cats).filter((o) => o !== c && !o.hidden).sort((a, b) => dist2(a.pos, c.pos) - dist2(b.pos, c.pos))[0];
      return { at: h.pos, who: h };
    }
  }
}
/** Lays paw prints to whatever helps. False when there is nowhere to go. */
export function leadTo(w: World, n: NeedId): boolean {
  const to = wayTo(w, n), c = w.cat; if (!to) return false; const from = c.needs[n], end = w.clock + 90;
  guideTo(w, to.at, { spot: to.spot, who: to.who, id: to.id, need: n, until: () => c !== w.cat || w.clock > end || c.needs[n] > Math.min(94, from + CARE.forgive) }); return true;
}
/** Tells the player when their own cat needs something: once when low, once when urgent. */
export function stepCare(w: World, dt: number): void {
  for (const c of Object.values(w.cats)) c.gloom += (sadness(c) - c.gloom) * Math.min(1, dt * 1.6);
  if (!w.controlled || w.tutorial || w.hs.phase === 'count' || w.hs.phase === 'seek') return;
  const c = w.cat, told = (c.told ??= {});
  for (const n of NEED_IDS) {
    const v = c.needs[n], was = told[n] ?? 0; if (v > NEEDS[n].low + CARE.forgive) told[n] = 0;
    const now = urgent(c, n) ? 2 : v <= NEEDS[n].low ? 1 : 0; if (now <= was) continue; told[n] = now;
    w.bus.emit('notice', { text: t(SAY[n][now - 1], { cat: CATS[c.id].name }), icon: ICON[n] }); if (now === 2) { w.emote(c, ICON[n], 3); if (!w.guide) leadTo(w, n); }
  }
  // Still urgent: the cat says so itself, which also brings somebody to an empty bowl.
  if ((urgent(c, 'hunger') || urgent(c, 'thirst')) && !c.action && c.grounded && w.cooled(c, 'beg')) { if (c.cool.beg !== undefined) { c.oneShot = { anim: 'meow', until: w.clock + 0.75 }; w.emote(c, urgent(c, 'hunger') ? 'fish' : 'drop'); w.bus.emit('meow', { cat: c.id, player: true, pos: c.pos }); } w.setCool(c, 'beg', CARE.again); }
}
