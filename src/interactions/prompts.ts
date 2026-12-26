import { CATS } from '../config/cats';
import { HEAD, partAt, poseOf } from '../physics/body';
import { HUMANS } from '../config/humans';
import { PROPS } from '../config/props';
import { GAPS } from '../config/skills';
import { cannot, squeeze, topple } from '../game/skills';
import * as A from './catActions';
import { angleTo, dist2, type CatAction, type World } from '../game/world';
import { CAT_IDS, HUMAN_IDS, type MessType, type Spot } from '../game/types';

export interface Interaction { id: string; label: string; icon: string; make: () => CatAction }
const MESS: Record<MessType, string> = { poop: 'Bury the evidence', puddle: 'Paw at the puddle', shards: 'Sweep up the bits', fluff: 'Gather the fluff', spill: 'Lap up the spill', rubbish: 'Tidy the rubbish', laundry: 'Paw the laundry together', soil: 'Scoop up the soil', paws: 'Wipe the paw prints' };

/** Everything within reach of the player's cat, best first. */
export function interactions(w: World): Interaction[] {
  const c = w.cat; if (c.action || c.arcs.length || !c.grounded) return [];
  const out: { s: number; i: Interaction }[] = [], nose = partAt(c.pos, poseOf(c), HEAD.at);
  const add = (x: number, z: number, y: number, reach: number, bias: number, i: Interaction): void => {
    // Reach is measured from the nose or the middle, whichever is closer.
    const d = Math.min(Math.hypot(x - c.pos.x, z - c.pos.z), Math.hypot(x - nose.x, z - nose.z) + 0.05), dy = Math.abs(y - c.pos.y); if (d > reach) return;
    let a = 0; if (d > 0.15) { a = angleTo(c.pos, { x, z }) - c.yaw; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); }
    if (a > 2.2 && d > 0.35) return;
    out.push({ s: d + a * 0.22 + dy * 0.35 - bias, i });
  };
  const n = c.needs;
  for (const s of w.spots) {
    const dx = Math.abs(s.pos.x - c.pos.x), dz = Math.abs(s.pos.z - c.pos.z); if (dx > 1.1 || dz > 1.1 || s.pos.y - c.pos.y > 1.3) continue;
    if (w.spotTaken(s, c.id)) continue;
    const at = (label: string, icon: string, make: () => CatAction, reach: number, bias: number): void => add(s.pos.x, s.pos.z, s.pos.y, reach, bias, { id: s.id, label, icon, make });
    if (s.kind === 'food') { const b = w.bowlAt(s.furniture); if (b && b.level > 5) at(n.hunger > 97 ? 'Too full to eat' : 'Eat', 'fish', () => (n.hunger > 97 ? sniff(w) : A.eat(w, c, s)), 0.75, 0.35 + (100 - n.hunger) / 250); else at('Ask for food', 'fish', () => beg(w), 0.75, 0.3); }
    else if (s.kind === 'water') { const b = w.bowls.find((q) => q.spot === s); if (b && b.level > 5) at(s.pos.y > 0.4 ? 'Drink from the tap' : 'Drink', 'drop', () => A.drink(w, c, s), 0.75, 0.3 + (100 - n.thirst) / 250); }
    else if (s.kind === 'litter') at('Use the litter box', 'litter', () => A.useLitter(w, c, s), 0.7, 0.3 + (100 - n.toilet) / 200);
    else if (s.kind === 'scratch') at(`Scratch the ${s.label}`, 'claw', () => A.scratch(w, c, s), 0.62, 0.1);
    else if (s.kind === 'sleep') at(`Nap: ${s.label.toLowerCase()}`, 'zzz', () => A.sleep(w, c, s, 60), 0.85, -0.12 + (100 - n.energy) / 260);
    else if (s.kind === 'window') at('Watch the birds', 'eye', () => A.sitAt(w, c, s, 60), 0.8, -0.05);
    else if (s.kind === 'tv') at(w.tvOn ? 'Turn off the TV' : 'Turn on the TV', 'tv', () => A.toggleTv(w, c, s), 0.6, -0.1);
  }
  for (const m of w.messes) add(m.x, m.z, m.y, 0.65, 0.2, { id: `mess${m.id}`, label: MESS[m.type], icon: 'sparkle', make: () => A.buryMess(w, c, m) });
  for (const p of w.props.values()) {
    if (p.status !== 'home' && p.status !== 'displaced') continue; if (Math.abs(p.pos.x - c.pos.x) > 0.8 || Math.abs(p.pos.z - c.pos.z) > 0.8 || Math.abs(p.pos.y - c.pos.y) > 0.7) continue;
    const d = PROPS[p.type];
    if (d.heavy) { if (p.status === 'home') add(p.pos.x, p.pos.z, 0, 0.8, 0.26, c.id === 'tom' ? { id: p.id, label: `Push over the ${d.name}`, icon: 'bang', make: () => topple(w, c, p) } : { id: p.id, label: `Too heavy: the ${d.name}`, icon: 'lock', make: () => cannot(w, c, 'tom', p.pos) }); continue; }
    add(p.pos.x, p.pos.z, p.pos.y, 0.72, d.toy ? 0.22 : 0.24, d.toy ? { id: p.id, label: `Play with the ${d.name}`, icon: 'ball', make: () => A.playToy(w, c, p) } : { id: p.id, label: `Knock the ${d.name}`, icon: 'paw', make: () => A.knock(w, c, p) });
  }
  for (const g of GAPS) { const s = g.sides.find((q) => dist2(q, c.pos) < 0.55); if (s) add(g.at.x, g.at.z, 0, 0.95, 0.42, c.id === 'bella' ? { id: g.id, label: 'Squeeze through the gap', icon: 'paw', make: () => squeeze(w, c, g) } : { id: g.id, label: `Too narrow for ${CATS[c.id].name}`, icon: 'lock', make: () => cannot(w, c, 'bella', g.at) }); }
  for (const id of HUMAN_IDS) {
    const h = w.humans[id], name = HUMANS[id].name; if (Math.abs(h.pos.y - c.pos.y) > 0.9) continue;
    if (id === 'juwan' && h.carry === 'mop') add(h.pos.x, h.pos.z, c.pos.y, 1.1, 0.45, { id: 'mop', label: 'Attack the mop', icon: 'claw', make: () => A.stealMop(w, c) });
    const label = h.state === 'Sleep' ? `Wake ${name}` : h.state === 'UsePhone' ? `Interrupt ${name}’s phone` : `Rub against ${name}`;
    add(h.pos.x, h.pos.z, c.pos.y, 1.0, 0.18, { id: `h.${id}`, label, icon: 'heart', make: () => A.rubHuman(w, c, id) });
  }
  for (const id of CAT_IDS) {
    if (id === c.id) continue; const o = w.cats[id]; if (Math.abs(o.pos.y - c.pos.y) > 0.4 || o.hidden) continue;
    const quiet = o.state === 'Sleep' || o.needs.hygiene < 55;
    add(o.pos.x, o.pos.z, o.pos.y, 1.05, 0.3, { id: `c.${id}`, label: quiet ? `Groom ${CATS[id].name}` : `Play with ${CATS[id].name}`, icon: quiet ? 'heart' : 'paw', make: () => (quiet ? A.groomFriend(w, c, o) : A.playCat(w, c, o)) });
  }
  w.butterflies.forEach((b, i) => add(b.x, b.z, 0, 1.5, 0.5, { id: `b${i}`, label: 'Chase the butterfly', icon: 'paw', make: () => A.chaseButterfly(w, c, i) }));
  return out.sort((a, b) => a.s - b.s).slice(0, 4).map((x) => x.i);
}
const sniff = (w: World): CatAction => ({ kind: 'sniff', state: 'Interact', anim: 'eat', at: null, to: null, dur: 0.8, end: () => w.emote(w.cat, 'grump') });
const beg = (w: World): CatAction => ({ kind: 'beg', state: 'Interact', anim: 'meow', at: null, to: null, dur: 1.2, end: () => { w.emote(w.cat, 'fish'); w.bus.emit('meow', { cat: w.player, player: true, pos: w.cat.pos }); const h = HUMAN_IDS.map((i) => w.humans[i]).filter((x) => x.state !== 'Sleep').sort((a, b) => dist2(a.pos, w.cat.pos) - dist2(b.pos, w.cat.pos))[0]; if (h) { h.cool.feedAsk = w.clock + 60; w.bus.emit('notice', { text: `${HUMANS[h.id].name} heard you`, icon: 'fish' }); } } });

/** Closest free hiding place for the hide key. */
export function hideNear(w: World): Spot | null {
  const c = w.cat; let best: Spot | null = null, bd = 1.05;
  for (const s of w.spots) { if (s.kind !== 'hide' || w.spotTaken(s, c.id) || Math.abs(s.pos.y - c.pos.y) > 0.35) continue; const d = Math.min(dist2(s.pos, c.pos), s.catApproach ? dist2(s.catApproach, c.pos) + 0.25 : 9); if (d < bd) { bd = d; best = s; } }
  return best;
}
