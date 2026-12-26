import { CHAOS, EXP, EXP_FATIGUE, MAX_LEVEL, expForLevel } from '../config/balance';
import { ACHIEVEMENTS } from '../achievements/achievements';
import { checkMissions } from '../missions/missions';
import { keepMemory } from '../missions/stories';
import { keepPhoto } from '../game/photo';
import { ITEMS, ITEM_BY_ID } from '../inventory/items';
import { TOY_TYPES } from '../config/props';
import { CARE, thriving } from '../game/care';
import type { World } from '../game/world';
import { bump, collect } from './progress';

/** Listens to what happens in the house and turns the player's part of it into EXP,
 *  counters, achievements and missions. */
export function wireProgress(w: World): void {
  const recent: Record<string, number[]> = {};
  const bus = w.bus;

  const gain = (amount: number, reason: string, key?: string): void => {
    const p = w.progress; let n = amount;
    if (key) {
      const list = (recent[key] = (recent[key] ?? []).filter((t) => w.clock - t < EXP_FATIGUE.window && t <= w.clock));
      if (list.length && w.clock - list[list.length - 1] < EXP_FATIGUE.cooldown) return;
      n = Math.round(amount * EXP_FATIGUE.factors[Math.min(list.length, EXP_FATIGUE.factors.length - 1)]); list.push(w.clock); if (thriving(w.cat)) n = Math.round(n * CARE.bonus);
    }
    // The first level belongs to the end of the tutorial, not to walking through doors.
    if (w.tutorial && p.level === 1 && reason !== 'Tutorial finished') n = Math.min(n, expForLevel(1) - 1 - p.exp);
    if (n < 1) return;
    p.exp += n; p.totalExp += n; bus.emit('exp', { amount: n, reason });
    while (p.level < MAX_LEVEL && p.exp >= expForLevel(p.level)) {
      p.exp -= expForLevel(p.level); p.level++; bus.emit('levelUp', { level: p.level }); bus.emit('sound', { name: 'levelup' });
      for (const it of ITEMS) if (it.level === p.level) unlock(it.id);
    }
    if (p.level >= MAX_LEVEL) p.exp = Math.min(p.exp, expForLevel(MAX_LEVEL));
  };
  const unlock = (id: string): void => {
    const p = w.progress; if (p.unlocked.includes(id)) return; p.unlocked.push(id);
    if (ITEM_BY_ID[id]?.kind === 'toy') { p.toysOut.push(id); placeToy(w, id); }
    bus.emit('unlocked', { item: id });
  };
  let checking = false;
  const check = (): void => {
    if (checking) return; checking = true; const p = w.progress;
    for (const a of ACHIEVEMENTS) {
      const s = (p.achievements[a.id] ??= { progress: 0, done: false, at: 0 }); if (s.done) continue;
      s.progress = Math.min(a.goal, a.value(p));
      if (s.progress >= a.goal) { s.done = true; s.at = w.day; bump(p, 'achievements'); bus.emit('achievement', { id: a.id }); bus.emit('sound', { name: 'achievement' }); gain(a.exp, a.title); unlock(a.reward); }
    }
    for (const m of checkMissions(p)) { bus.emit('missionDone', { id: m.id, title: m.title }); bus.emit('sound', { name: 'mission' }); bump(p, 'missions'); gain(m.exp, 'Mission complete'); }
    checking = false;
  };
  const act = (kind: string): void => { bump(w.progress, 'activities'); collect(w.progress, 'activityKinds', kind); };
  const mine = (e: { player: boolean }): boolean => e.player;

  bus.on('tutorialDone', () => { const p = w.progress; gain(Math.max(30, p.level === 1 ? expForLevel(1) - p.exp : 0), 'Tutorial finished'); check(); });
  bus.on('ate', (e) => { if (!mine(e)) return; bump(w.progress, 'eat'); act('eat'); gain(EXP.eat, 'Good meal', 'eat'); check(); });
  bus.on('drank', (e) => { if (!mine(e)) return; bump(w.progress, 'drink'); act('drink'); gain(EXP.drink, 'Refreshing', 'drink'); check(); });
  bus.on('slept', (e) => { if (!mine(e)) return; bump(w.progress, 'sleep'); act('sleep'); collect(w.progress, 'sleepSpots', e.spot); if (e.room.startsWith('bedroom')) bump(w.progress, 'sleepBedroom'); gain(EXP.sleep, 'Cat nap', 'sleep'); check(); });
  bus.on('groomed', (e) => { if (!mine(e)) return; bump(w.progress, 'groom'); act('groom'); gain(EXP.groom, 'Looking sharp', 'groom'); check(); });
  bus.on('litterUsed', (e) => { if (!mine(e)) return; bump(w.progress, 'litter'); act('litter'); gain(EXP.groom, 'Very civilised', 'litter'); check(); });
  bus.on('scratched', (e) => { if (!mine(e)) return; bump(w.progress, 'scratch'); act('scratch'); collect(w.progress, 'scratchTypes', e.type); gain(EXP.scratch, e.type === 'post' ? 'Scratched the post' : `Scratched the ${e.type}`, 'scratch'); check(); });
  bus.on('knocked', (e) => { w.addChaos(CHAOS.knock); if (!mine(e)) return; bump(w.progress, 'knock'); act('knock'); gain(EXP.knock, 'Gravity works', 'knock'); check(); });
  bus.on('broke', (e) => { w.addChaos(CHAOS.break); if (!mine(e)) return; bump(w.progress, 'broke'); gain(EXP.break, 'Oops', 'broke'); check(); });
  bus.on('played', (e) => {
    if (!mine(e)) return; bump(w.progress, 'play'); act('play'); if (TOY_TYPES.includes(e.toy)) { bump(w.progress, 'playToy'); if (collect(w.progress, 'toys', e.toy)) bus.emit('notice', { text: 'New toy discovered', icon: 'ball' }); }
    if (e.toy === 'butterfly') bump(w.progress, 'butterflies'); if (e.toy === 'laser') bump(w.progress, 'playToy'); gain(EXP.play, 'Playtime', `play.${e.toy}`); check();
  });
  bus.on('equipmentPlayed', (e) => { if (!mine(e)) return; bump(w.progress, 'mop'); check(); });
  bus.on('messMade', (e) => { if (!mine(e)) return; bump(w.progress, 'messes'); check(); });
  bus.on('messCleaned', (e) => {
    if (e.by === 'player') { bump(w.progress, 'cleanHelp'); act('clean'); gain(EXP.clean, 'Tidied up', 'clean'); }
    else if (e.by === 'juwan') { bump(w.progress, e.madeByPlayer ? 'juwanCleaned' : 'juwanCleanedOther'); if (e.madeByPlayer) gain(EXP.clean, 'Juwan cleaned your mess', 'juwan'); }
    check();
  });
  bus.on('roomEntered', (e) => {
    if (!mine(e)) return; const p = w.progress; bump(p, `visit.${e.room}`); collect(p, 'weekRooms', e.room); if (w.isNight) collect(p, 'nightRooms', e.room);
    if (collect(p, 'rooms', e.room)) gain(EXP.room, 'New room discovered'); check();
  });
  bus.on('hid', (e) => { if (!mine(e)) return; const p = w.progress; bump(p, 'hide'); act('hide'); const fresh = collect(p, 'hideSpots', e.spot); collect(p, 'weekSpots', e.spot); if (e.type === 'box') collect(p, 'boxes', e.spot); gain(fresh ? EXP.hide : 5, fresh ? 'New hiding place' : 'Hidden', fresh ? undefined : 'hide'); check(); });
  bus.on('skill', (e) => { if (!mine(e)) return; if (collect(w.progress, 'skills', e.id)) { gain(EXP.skill, 'Special skill'); bus.emit('sound', { name: 'collect' }); } act('skill'); check(); });
  bus.on('photo', (e) => { bump(w.progress, 'photos'); const n = keepPhoto(w, e.subjects); if (n) gain(EXP.photo * n, 'Good picture'); check(); });
  bus.on('storyStep', () => gain(EXP.storyStep, 'Story'));
  bus.on('storyDone', (e) => { keepMemory(w, e.id); gain(EXP.story, 'Story finished'); bus.emit('sound', { name: 'mission' }); check(); });
  bus.on('hideWon', (e) => { bump(w.progress, 'hideWins'); act('hideWin'); gain(EXP.hideWin + Math.min(4, e.close ?? 0) * EXP.closeCall, 'Won hide and seek'); check(); });
  bus.on('closeCall', () => { bump(w.progress, 'closeCalls'); check(); });
  bus.on('hideLost', () => { bump(w.progress, 'hideLosses'); gain(5, 'Good try', 'hideLost'); check(); });
  bus.on('interactedHuman', (e) => { if (!mine(e)) return; const p = w.progress; bump(p, `human.${e.human}`); collect(p, 'humans', e.human); act('human'); gain(EXP.human, 'Human contact', `human.${e.human}`); check(); });
  bus.on('petted', (e) => { if (!mine(e)) return; collect(w.progress, 'pettedBy', e.human); bump(w.progress, 'petted'); bump(w.progress, `human.${e.human}`); collect(w.progress, 'humans', e.human); check(); });
  bus.on('catSocial', (e) => { if (!mine(e)) return; bump(w.progress, 'catSocial'); act('social'); gain(EXP.social, 'Cat company', 'social'); check(); });
  bus.on('collectible', (e) => { if (collect(w.progress, 'collectibles', e.id)) { gain(EXP.collectible, 'Golden fish biscuit'); bus.emit('sound', { name: 'collect' }); check(); } });
  bus.on('rareAnim', (e) => { if (collect(w.progress, 'rare', e.anim)) { bus.emit('notice', { text: `Rare animation seen: ${e.anim}`, icon: 'star' }); check(); } });
  bus.on('funnyEvent', (e) => { if (!w.controlled) return; collect(w.progress, 'events', e.id); bump(w.progress, 'eventsSeen'); check(); });
}
export function placeToy(w: World, type: string): void {
  const id = `unlock.${type}`; if (w.props.has(id)) return; const i = ['featherBall', 'bouncyStar', 'goldFish'].indexOf(type); w.addProp(id, type, 6.0 + i * 0.4, 0, 1.9);
}
