import { count, size, type Progress } from '../progression/progress';
import { ROOMS, COLLECTIBLES } from '../environment/layout';
import { TOY_TYPES } from '../config/props';
import { ALL_SKILLS } from '../config/skills';

/** Family stories in missions/stories.ts. Checked by a test. */
export const STORY_COUNT = 7;
export interface Achievement { id: string; title: string; text: string; goal: number; value: (p: Progress) => number; exp: number; reward: string }
/** Toys that exist from the start. Unlockable toys are a bonus, never a requirement. */
export const BASE_TOYS = TOY_TYPES.filter((t) => !['featherBall', 'bouncyStar', 'goldFish'].includes(t));
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'troublemaker', title: 'Professional Troublemaker', text: 'Scratch 20 objects', goal: 20, value: (p) => count(p, 'scratch'), exp: 60, reward: 'sunglasses' },
  { id: 'tableTerror', title: 'Table Terror', text: 'Knock 50 objects off tables', goal: 50, value: (p) => count(p, 'knock'), exp: 80, reward: 'collarTeal' },
  { id: 'sleepExpert', title: 'Sleep Expert', text: 'Sleep in 10 different locations', goal: 10, value: (p) => size(p, 'sleepSpots'), exp: 60, reward: 'nightcap' },
  { id: 'foodHunter', title: 'Food Hunter', text: 'Eat 20 meals', goal: 20, value: (p) => count(p, 'eat'), exp: 60, reward: 'chefHat' },
  { id: 'disguise', title: 'Master of Disguise', text: 'Win 10 hide-and-seek games', goal: 10, value: (p) => count(p, 'hideWins'), exp: 120, reward: 'ninja' },
  { id: 'explorer', title: 'Little Explorer', text: 'Discover every room', goal: ROOMS.length, value: (p) => size(p, 'rooms'), exp: 60, reward: 'glassesRound' },
  { id: 'chaosCreator', title: 'Chaos Creator', text: 'Create 20 household messes', goal: 20, value: (p) => count(p, 'messes'), exp: 80, reward: 'cone' },
  { id: 'goodKitty', title: 'Good Kitty', text: 'Complete 10 cleaning activities', goal: 10, value: (p) => count(p, 'cleanHelp'), exp: 80, reward: 'medal' },
  { id: 'favourite', title: 'Human’s Favourite', text: 'Receive affection from Fahim and Dhilah', goal: 2, value: (p) => (p.sets.pettedBy ?? []).filter((h) => h !== 'juwan').length, exp: 40, reward: 'collarPink' },
  { id: 'neverEnding', title: 'The Never-Ending Job', text: 'Make Juwan clean 20 messes', goal: 20, value: (p) => count(p, 'juwanCleaned'), exp: 100, reward: 'mopHat' },
  { id: 'boxLover', title: 'Box Lover', text: 'Hide inside 10 different boxes', goal: 10, value: (p) => size(p, 'boxes'), exp: 70, reward: 'boxHat' },
  { id: 'midnight', title: 'Midnight Explorer', text: 'Visit 6 rooms at night', goal: 6, value: (p) => size(p, 'nightRooms'), exp: 50, reward: 'collarStar' },
  { id: 'scratcher', title: 'Master Scratcher', text: 'Scratch 5 different types of furniture', goal: 5, value: (p) => size(p, 'scratchTypes'), exp: 60, reward: 'patchCape' },
  { id: 'toyCollector', title: 'Toy Collector', text: 'Discover every toy', goal: BASE_TOYS.length, value: (p) => (p.sets.toys ?? []).filter((t) => BASE_TOYS.includes(t)).length, exp: 90, reward: 'wings' },
  { id: 'social', title: 'Social Cat', text: 'Interact with every human', goal: 3, value: (p) => size(p, 'humans'), exp: 40, reward: 'friendBow' },
  // Five more: exploration, funny events and cat company
  { id: 'biscuits', title: 'Fish Biscuit Finder', text: 'Find every hidden golden fish biscuit', goal: COLLECTIBLES.length, value: (p) => size(p, 'collectibles'), exp: 120, reward: 'collarGold' },
  { id: 'party', title: 'Life of the Party', text: 'Witness 8 different funny events', goal: 8, value: (p) => size(p, 'events'), exp: 70, reward: 'partyHat' },
  { id: 'friends', title: 'Best of Friends', text: 'Play with or groom other cats 15 times', goal: 15, value: (p) => count(p, 'catSocial'), exp: 60, reward: 'starShades' },
  { id: 'rare', title: 'Rare Sightings', text: 'See 3 different rare animations', goal: 3, value: (p) => size(p, 'rare'), exp: 50, reward: 'monocle' },
  { id: 'garden', title: 'Garden Ranger', text: 'Chase 5 butterflies', goal: 5, value: (p) => count(p, 'butterflies'), exp: 50, reward: 'sprout' },
  { id: 'skills', title: 'Three of a Kind', text: 'Use Bella, Tom and Simba’s special skills everywhere', goal: ALL_SKILLS.length, value: (p) => size(p, 'skills'), exp: 100, reward: 'teamScarf' },
  { id: 'family', title: 'Part of the Family', text: 'Finish every family story', goal: STORY_COUNT, value: (p) => size(p, 'stories'), exp: 120, reward: 'locket' },
  { id: 'photos', title: 'Picture Perfect', text: 'Photograph eight different things', goal: 8, value: (p) => size(p, 'photos'), exp: 80, reward: 'beret' },
];
