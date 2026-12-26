import type { NeedId } from '../game/types';

/** All balancing numbers live here. Needs: 100 = satisfied, 0 = urgent. */
export const TIME = {
  /** In-game minutes that pass per real second. A day lasts 24 real minutes. */
  minutesPerSecond: 1,
  startHour: 8,
};

export const NEEDS: Record<NeedId, { label: string; max: number; perHour: number; low: number; urgent: number; recovery: string }> = {
  hunger: { label: 'Hunger', max: 100, perHour: 6.5, low: 45, urgent: 20, recovery: 'Eat from a food bowl' },
  thirst: { label: 'Thirst', max: 100, perHour: 7.5, low: 45, urgent: 20, recovery: 'Drink from a bowl, tap or pond' },
  energy: { label: 'Energy', max: 100, perHour: 5, low: 35, urgent: 15, recovery: 'Sleep somewhere comfortable' },
  hygiene: { label: 'Hygiene', max: 100, perHour: 4, low: 45, urgent: 20, recovery: 'Groom yourself or a friend' },
  toilet: { label: 'Toilet', max: 100, perHour: 6.5, low: 40, urgent: 18, recovery: 'Use a litter box' },
  happiness: { label: 'Happiness', max: 100, perHour: 4.5, low: 45, urgent: 20, recovery: 'Play, explore and cause trouble' },
  affection: { label: 'Affection', max: 100, perHour: 4, low: 45, urgent: 20, recovery: 'Rub against people or other cats' },
};

export const RECOVERY = {
  eatPerSecond: 16, eatSeconds: 4.5, bowlPerSecond: 7, eatToilet: 1.6,
  drinkPerSecond: 20, drinkSeconds: 3.6, waterPerSecond: 5, drinkToilet: 1.4,
  sleepPerSecond: 3.2, groomPerSecond: 9, groomSeconds: 5,
  playHappiness: 14, scratchHappiness: 8, knockHappiness: 5, petAffection: 22, petHappiness: 8, rubAffection: 16,
  catSocialAffection: 9, scoldHappiness: -5, dirtyHygiene: -8,
};

export const EXP = {
  eat: 5, drink: 3, sleep: 5, scratch: 10, knock: 8, room: 8, play: 5, hide: 15, hideWin: 30, human: 5,
  clean: 10, special: 50, skill: 15, closeCall: 5, storyStep: 8, photo: 6, story: 40, groom: 2, social: 4, collectible: 25, break: 4,
};
/** Repeating the same activity inside `window` seconds pays less each time. */
export const EXP_FATIGUE = { window: 150, factors: [1, 0.75, 0.5, 0.25, 0.1], cooldown: 1.2 };
/** EXP needed to go from level n to n + 1. */
export const expForLevel = (n: number): number => Math.round(60 + (n - 1) * 45 + Math.pow(n - 1, 1.6) * 8);
export const MAX_LEVEL = 30;

export const CHAOS = {
  scratch: 5, knock: 4, break: 7, mess: 6, disturb: 4, event: 5,
  clean: -9, repair: -8, tidy: -3,
  /** Points lost per second once the house is calm. */
  calm: 0.22,
  perMessFloor: 5, perDisplacedFloor: 1,
  alertAt: 30, wildAt: 65,
};

export const MOVE = {
  walk: 1.45, run: 3.7, crouch: 0.75, accel: 14, turn: 11, gravity: 15.5, jump: 5.75, superJump: 6.9,
  radius: 0.11, height: 0.34, crouchHeight: 0.24, step: 0.13, mantle: 0.24,
  humanWalk: 1.15, humanHurry: 2.0, humanRadius: 0.24,
};

export const JUWAN = { cleanSeconds: { poop: 5, puddle: 5, shards: 6, fluff: 4, spill: 4, rubbish: 7, paws: 3, laundry: 6, soil: 7 }, interruptSeconds: 3.5, detectRange: 7 };

export const HIDE_SEEK = { countSeconds: 14, seekSeconds: 80, checkSeconds: 2.4, sightRange: 5.5, fov: 1.15, minSpots: 5 };

export const PHYSICS = { swatImpulse: 1.15, breakSpeed: 2.6, knockDrop: 0.22, respawnSeconds: 45 };

export const EVENTS = { firstAfter: 45, every: [55, 110] as [number, number] };

export const AUTOSAVE_SECONDS = 30;
