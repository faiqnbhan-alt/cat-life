import { CATS } from '../config/cats';
import { HUMANS } from '../config/humans';
import { hsActive } from '../ai/hideSeek';
import { hide, setAction } from '../interactions/catActions';
import { ROOM_BY_ID } from '../environment/layout';
import { collect, size } from '../progression/progress';
import { guideTo } from '../game/guide';
import type { GameEvents } from '../game/events';
import { HUMAN_IDS, type CatId, type HumanId, type Spot, type V3 } from '../game/types';
import { dist2, pick, type World } from '../game/world';

/** Little stories with the family, three steps each, one at a time. Nobody has to follow
 *  them, and nothing runs out. */
export type Treasure = 'keys' | 'hibiscus' | 'photo';
export interface StoryState { id: string; step: number; /** The other cat in it. */ cat: CatId | null; /** Seconds, or people, counted so far. */ n: number; seen: string[]; t: number }
interface Lead { at: V3; who?: { pos: V3 }; spot?: Spot; id?: string }
interface Step {
  /** What a player does here. */ play: HumanId | 'find' | 'nap' | 'mess' | 'mop' | 'lost' | 'friend' | 'jar' | 'eat' | 'hide' | 'clean' | 'calm' | 'everyone';
  text: string; /** Shown instead when the player is stuck. */ stuck?: (w: World, s: StoryState) => string | null;
  goal?: number; begin?: (w: World, s: StoryState) => void; lead?: (w: World, s: StoryState) => Lead | null;
  on?: Partial<{ [K in keyof GameEvents]: (e: GameEvents[K], w: World, s: StoryState) => boolean }>; tick?: (w: World, s: StoryState, dt: number) => boolean;
  /** Said by the person in the story once this is done. */ reply?: string;
}
export interface Story { id: string; who: HumanId; title: string; steps: [Step, Step, Step]; memory: string }

const FOUND = 0.6;
const meet = (id: HumanId, text: string, reply: string, more: Partial<Step> = {}): Step => ({ play: id, text, reply, lead: (w) => ({ at: w.humans[id].pos, who: w.humans[id] }), on: { interactedHuman: (e) => e.player && e.human === id && e.kind !== 'mop' }, ...more });
const find = (what: Treasure, text: string, x: number, z: number): Step => ({ play: 'find', text, begin: (w) => { const p = w.nav.cat.nearest(x, z) ?? { x, z }; w.find = { what, at: { x: p.x, y: 0, z: p.z } }; }, lead: (w) => (w.find ? { at: w.find.at } : null), tick: (w) => { if (!w.find || dist2(w.cat.pos, w.find.at) > FOUND || w.cat.pos.y > 0.4) return false; w.holding = w.find.what; w.find = null; w.bus.emit('sound', { name: 'collect' }); return true; } });
/** Puts the lost cat to sleep in a box or under a bed, somewhere else in the house. */
function loseCat(w: World, s: StoryState): void {
  if (!s.cat || s.cat === w.player) s.cat = w.player === 'tom' ? 'bella' : 'tom'; const c = w.cats[s.cat], far = w.spots.filter((q) => q.kind === 'hide' && q.catApproach && q.room !== 'garden' && q.room !== 'balcony' && q.room !== w.cat.room && !w.spotTaken(q, s.cat as CatId));
  setAction(w, c, { ...hide(w, c, pick(far), 9999), kind: 'lost' });
}

export const STORIES: Story[] = [
  { id: 'keys', who: 'fahim', title: 'The missing keys', memory: 'Fahim was late. {cat} was a hero.', steps: [
    meet('fahim', 'Ask Fahim why he is worried', 'Have you seen my keys, little one?'), find('keys', 'Look for the keys behind the big sofa', -6, 3.45), meet('fahim', 'Bring the keys to Fahim', 'My keys! You are a genius!', { begin: (w) => { w.holding = 'keys'; } })] },
  { id: 'flower', who: 'dhilah', title: 'A flower for Dhilah', memory: 'It was only slightly chewed.', steps: [
    find('hibiscus', 'Pick a hibiscus in the garden', 2.5, 13.3), meet('dhilah', 'Bring the flower to Dhilah', 'For me? Oh, my heart!', { begin: (w) => { w.holding = 'hibiscus'; } }),
    { play: 'nap', text: 'Take a nap on Dhilah’s bed', reply: 'Sleep well, sweetheart.', lead: (w) => { const b = w.spots.find((q) => q.kind === 'sleep' && q.furniture === 'bedDhilah'); return b ? { at: b.pos, spot: b } : null; }, on: { slept: (e) => e.player && e.room === 'bedroom1' } }] },
  { id: 'mop', who: 'juwan', title: 'The war on the mop', memory: 'A truce was signed. It lasted an hour.', steps: [
    { play: 'mess', text: 'Make a mess for Juwan', stuck: () => 'Knock over something that breaks or spills', reply: 'WHY. Why me?!', on: { messMade: (e) => e.player } },
    { play: 'mop', text: 'Attack the mop while Juwan cleans', stuck: (w) => (w.messes.length ? null : 'He has nothing to clean. Make another mess'), lead: (w) => (w.humans.juwan.carry === 'mop' ? { at: w.humans.juwan.pos, who: w.humans.juwan } : null), on: { equipmentPlayed: (e) => e.player } },
    meet('juwan', 'Make up with Juwan', 'Fine. Truce. But I am watching you.')] },
  { id: 'lost', who: 'dhilah', title: 'Somebody is missing', memory: 'Found asleep. Of course.', steps: [
    meet('dhilah', 'Dhilah is looking for {other}. Go and ask', 'I cannot find that cat anywhere. Can you?', { begin: (_w, s) => { s.cat = null; } }),
    { play: 'lost', text: 'Find {other}. Listen for snoring', begin: loseCat,
      stuck: (w, s) => (s.cat ? `Try the ${ROOM_BY_ID[w.cats[s.cat].room].name.toLowerCase()}` : null),
      tick: (w, s) => { if (!s.cat || s.cat === w.player) { loseCat(w, s); return false; } const o = w.cats[s.cat]; if (o.action?.kind !== 'lost') { loseCat(w, s); return false; } if (o.phase === 'do' && w.cooled(o, 'snore')) { w.setCool(o, 'snore', 4); w.emote(o, 'zzz', 2.4); w.bus.emit('sound', { name: 'purr', pos: o.pos }); } return o.phase === 'do' && dist2(o.pos, w.cat.pos) < 1; } },
    { play: 'friend', text: 'Say hello to {other}', reply: 'There you are! Both of you!', begin: (w, s) => { if (!s.cat || s.cat === w.player) s.cat = w.player === 'tom' ? 'bella' : 'tom'; const o = w.cats[s.cat]; if (o.action?.kind === 'lost') setAction(w, o, null); w.emote(o, 'heart'); }, lead: (w, s) => (s.cat ? { at: w.cats[s.cat].pos, who: w.cats[s.cat] } : null), on: { catSocial: (e) => e.player } }] },
  { id: 'snack', who: 'fahim', title: 'The great snack robbery', memory: 'Nobody ever proved anything.', steps: [
    { play: 'jar', text: 'Knock over the treat jar in the cat café', lead: (w) => { const p = [...w.props.values()].find((q) => q.type === 'treatJar' && q.status === 'home'); return p ? { at: p.pos, id: p.id } : null; }, stuck: (w) => ([...w.props.values()].some((q) => q.type === 'treatJar' && q.status === 'home') ? null : 'The jar is not back yet. Give them a moment'), on: { knocked: (e) => e.player && e.type === 'treatJar', broke: (e) => e.player && e.type === 'treatJar' } },
    { play: 'eat', text: 'Eat something before anybody comes', lead: (w) => { const b = w.bowls.filter((q) => q.kind === 'food' && q.level > 6).sort((a, c) => dist2(a.spot.pos, w.cat.pos) - dist2(c.spot.pos, w.cat.pos))[0]; return b ? { at: b.spot.pos, spot: b.spot } : null; }, on: { ate: (e) => e.player } },
    { play: 'hide', text: 'Hide until it blows over', goal: 6, reply: 'Who did this? …Never mind.', lead: (w) => { const s = w.spots.filter((q) => q.kind === 'hide' && q.hideType === 'box' && q.catApproach && !w.spotTaken(q, w.player)).sort((a, b) => dist2(a.pos, w.cat.pos) - dist2(b.pos, w.cat.pos))[0]; return s ? { at: s.pos, spot: s } : null; }, tick: (w, s, dt) => { if (w.cat.hidden) s.n += dt; return s.n >= 6; } }] },
  { id: 'helper', who: 'juwan', title: 'Juwan’s day off', memory: 'He sat down for the first time in weeks.', steps: [
    { play: 'clean', text: 'Clean up one mess by yourself', begin: (w) => { if (!w.messes.length) { const p = w.nav.cat.nearest(-3.1, 4.4); if (p) w.addMess('rubbish', p.x, p.z, null, false); } }, lead: (w) => { const m = [...w.messes].sort((a, b) => dist2(a, w.cat.pos) - dist2(b, w.cat.pos))[0]; return m ? { at: { x: m.x, y: m.y, z: m.z } } : null; }, stuck: (w) => (w.messes.length ? null : 'It is spotless. Wait for the next mess, or make one'), on: { messCleaned: (e) => e.by === 'player' } },
    { play: 'calm', text: 'Keep the house peaceful for a while', goal: 30, stuck: (w) => (w.chaos < 25 ? null : 'Too much chaos. Let it settle, or help to clean'), tick: (w, s, dt) => { if (w.chaos < 25) s.n += dt; return s.n >= 30; } },
    meet('juwan', 'Keep Juwan company', 'You know what? You are all right.')] },
  { id: 'photo', who: 'dhilah', title: 'The family photo', memory: 'Three people, three cats, one blurry photo.', steps: [
    find('photo', 'Find the old photo in the second bedroom', 6.4, -4.4), meet('dhilah', 'Show Dhilah the photo', 'Look how small you were! We need a new one.', { begin: (w) => { w.holding = 'photo'; } }),
    { play: 'everyone', text: 'Fetch everybody: rub against all three', goal: 3, reply: 'Everyone say MEOW!', lead: (w, s) => { const h = HUMAN_IDS.filter((i) => !s.seen.includes(i)).map((i) => w.humans[i]).sort((a, b) => dist2(a.pos, w.cat.pos) - dist2(b.pos, w.cat.pos))[0]; return h ? { at: h.pos, who: h } : null; }, on: { interactedHuman: (e, _w, s) => { if (e.player && !s.seen.includes(e.human)) s.seen.push(e.human); s.n = s.seen.length; return s.n >= 3; } } }] },
];
export const STORY_BY_ID = Object.fromEntries(STORIES.map((s) => [s.id, s])) as Record<string, Story>;
/** Seconds of play between stories, and before the first clue. */
const GAP = { first: 14, next: 75, stuck: 30 };

export const storyNow = (w: World): (StoryState & { story: Story }) | null => { const s = w.progress.story, story = s && STORY_BY_ID[s.id]; return s && story ? { ...s, story } : null; };
const step = (s: StoryState): Step => STORY_BY_ID[s.id].steps[s.step];
const other = (w: World, s: StoryState): string => CATS[s.cat && s.cat !== w.player ? s.cat : w.player === 'tom' ? 'bella' : 'tom'].name;
/** The line on screen: what to do, or a clue once it has taken a while. */
export function storyText(w: World): string { const s = w.progress.story; if (!s || !STORY_BY_ID[s.id]) return ''; const q = step(s), clue = s.t > GAP.stuck ? q.stuck?.(w, s) : null; return (clue ?? q.text).replace('{other}', other(w, s)); }
export const storyGoal = (w: World): [number, number] | null => { const s = w.progress.story, g = s && step(s).goal; return s && g ? [Math.floor(s.n), g] : null; };
export function storyLead(w: World): Lead | null { const s = w.progress.story; return s && STORY_BY_ID[s.id] ? step(s).lead?.(w, s) ?? null : null; }
/** Paw prints to the next thing in the story. */
export function leadStory(w: World): boolean { const l = storyLead(w), s = w.progress.story; if (!l || !s) return false; const k = `${s.id}${s.step}`; guideTo(w, l.at, { spot: l.spot, who: l.who, id: l.id ?? 'story', until: () => !w.progress.story || `${w.progress.story.id}${w.progress.story.step}` !== k }); return true; }

export function startStory(w: World, id: string, at = 0): void { w.progress.story = { id, step: at, cat: null, n: 0, seen: [], t: 0 }; w.storyLive = ''; }
export function dropStory(w: World): void { w.progress.story = null; w.storyLive = ''; w.find = null; w.holding = null; }
function advance(w: World, s: StoryState): void {
  const story = STORY_BY_ID[s.id], q = step(s), h = w.humans[story.who]; w.find = null; if (q.play !== 'find') w.holding = null;
  if (q.reply && h.state !== 'Sleep') w.say(h, q.reply, 'happy', 4.2);
  s.step++; s.n = 0; s.seen = []; s.t = 0; w.storyLive = ''; w.bus.emit('storyStep', { id: s.id, step: s.step });
  if (s.step < story.steps.length) return;
  dropStory(w); w.storyAt = w.clock + GAP.next; w.rel(w.cat, story.who, 12); w.bus.emit('storyDone', { id: story.id, who: story.who });
}
export function wireStories(w: World): void {
  const names = new Set<keyof GameEvents>(STORIES.flatMap((s) => s.steps.flatMap((q) => Object.keys(q.on ?? {}) as (keyof GameEvents)[])));
  // The answer comes after everybody else has heard the news.
  for (const k of names) w.bus.on(k, (e) => { const s = w.progress.story; if (!s || !w.controlled || w.storyLive !== `${s.id}${s.step}`) return; const f = step(s).on?.[k] as ((e: unknown, w: World, s: StoryState) => boolean) | undefined; if (f?.(e, w, s)) w.storyNext = true; });
}
export function stepStory(w: World, dt: number): void {
  if (!w.controlled || w.tutorial || hsActive(w)) { w.storyAt = Math.max(w.storyAt, w.clock + (w.tutorial ? 6 : GAP.first)); return; }
  const s = w.progress.story;
  if (!s || !STORY_BY_ID[s.id]) {
    if (s) dropStory(w); if (w.clock < w.storyAt) return; const done = w.progress.sets.stories ?? [], next = STORIES.find((q) => !done.includes(q.id)); w.storyAt = w.clock + 5; if (!next) return;
    startStory(w, next.id); w.bus.emit('storyStart', { id: next.id, who: next.who }); if (!done.length) { const q = w.progress.story; if (q) { w.storyLive = `${q.id}0`; step(q).begin?.(w, q); if (!w.guide) leadStory(w); } } return;
  }
  const k = `${s.id}${s.step}`; if (w.storyLive !== k) { w.storyLive = k; w.storyNext = false; step(s).begin?.(w, s); }
  s.t += dt; if (w.storyNext || step(s).tick?.(w, s, dt)) { w.storyNext = false; advance(w, s); }
}
export const storiesDone = (w: World): number => size(w.progress, 'stories');
export const memoryOf = (s: Story, cat: string): string => s.memory.replace('{cat}', cat);
export const keepMemory = (w: World, id: string): boolean => { (w.progress.memories ??= {})[id] = w.player; return collect(w.progress, 'stories', id); };
export const storyPerson = (s: Story): string => HUMANS[s.who].name;
