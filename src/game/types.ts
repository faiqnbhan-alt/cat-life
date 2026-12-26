export type CatId = 'bella' | 'tom' | 'simba';
export type HumanId = 'fahim' | 'dhilah' | 'juwan';
export type AgentId = CatId | HumanId;
export const CAT_IDS: CatId[] = ['bella', 'tom', 'simba'];
export const HUMAN_IDS: HumanId[] = ['fahim', 'dhilah', 'juwan'];

/** Every need: 100 = satisfied, 0 = urgent. */
export type NeedId = 'hunger' | 'thirst' | 'energy' | 'hygiene' | 'toilet' | 'happiness' | 'affection';
export const NEED_IDS: NeedId[] = ['hunger', 'thirst', 'energy', 'hygiene', 'toilet', 'happiness', 'affection'];
export type Needs = Record<NeedId, number>;

export type RoomId =
  | 'living' | 'kitchen' | 'dining' | 'bedroom1' | 'bedroom2' | 'bathroom'
  | 'hallway' | 'balcony' | 'garden' | 'feeding' | 'litter';

export interface V3 { x: number; y: number; z: number }

export type CatState =
  | 'Idle' | 'Explore' | 'Walk' | 'Run' | 'Jump' | 'Eat' | 'Drink' | 'Sleep' | 'Groom'
  | 'Play' | 'Scratch' | 'Toilet' | 'Hide' | 'Follow' | 'Interact';
export type HumanState =
  | 'Idle' | 'Walk' | 'Sit' | 'Eat' | 'Sleep' | 'UsePhone' | 'WatchTV' | 'Clean' | 'FeedCats'
  | 'PetCat' | 'Investigate' | 'Search' | 'React' | 'Interact';

export type CatAnim =
  | 'idle' | 'walk' | 'run' | 'jump' | 'land' | 'sit' | 'sleep' | 'sleepBack' | 'loaf' | 'eat' | 'drink' | 'groom' | 'groomScratch'
  | 'scratch' | 'play' | 'pounce' | 'hide' | 'meow' | 'interact' | 'toilet' | 'stretch' | 'yawn' | 'tailChase' | 'sneeze';
export type HumanAnim =
  | 'stand' | 'walk' | 'sit' | 'sitEat' | 'sitPhone' | 'sitTV' | 'sleep' | 'phone' | 'pet' | 'clean' | 'investigate'
  | 'react' | 'despair' | 'search' | 'interact' | 'scold' | 'wave' | 'countdown' | 'play' | 'talk' | 'cook';

export type SpotKind =
  | 'sleep' | 'window' | 'perch' | 'hide' | 'scratch' | 'food' | 'water' | 'litter' | 'humanSit' | 'humanBed'
  | 'stove' | 'closet' | 'sink' | 'tv' | 'dance';
export type HideType = 'underBed' | 'behindSofa' | 'box' | 'curtain' | 'cupboard' | 'underTable' | 'behindFurniture';

export interface Spot {
  id: string;
  kind: SpotKind;
  /** Where the agent's feet go when using the spot. */
  pos: V3;
  yaw: number;
  room: RoomId;
  label: string;
  furniture: string;
  comfort?: number;
  hideType?: HideType;
  /** Which people may use this seat or bed. */
  owner?: HumanId;
  use?: 'eat' | 'tv' | 'relax' | 'desk';
  scratchType?: string;
  /** Nearest walkable points, filled in after navigation is built. */
  catApproach?: { x: number; z: number };
  humanApproach?: { x: number; z: number };
}

export type MessType = 'poop' | 'puddle' | 'shards' | 'fluff' | 'spill' | 'rubbish' | 'paws' | 'laundry' | 'soil';
export interface Mess {
  id: number;
  type: MessType;
  x: number; y: number; z: number;
  room: RoomId;
  by: CatId | null;
  byPlayer: boolean;
  /** 0 = untouched, 1 = gone. */
  progress: number;
  known: boolean;
  age: number;
  seed: number;
}

export type GameScreen =
  | 'loading' | 'menu' | 'playing' | 'paused' | 'characters' | 'achievements' | 'collection'
  | 'settings' | 'credits' | 'inventory' | 'stats' | 'missions' | 'saves' | 'newgame' | 'help' | 'photo';
