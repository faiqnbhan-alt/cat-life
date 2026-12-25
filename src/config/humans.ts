import type { HumanId } from '../game/types';

export type HairStyle = 'curly' | 'fringe' | 'long' | 'headscarf';
export interface HumanLook {
  name: string; skin: string; hair: HairStyle; hairColor: string;
  /** Headscarf print. Ignored for other hair. */
  scarf: 'floral' | 'black';
  shirt: string; panel: string; trim: string; sleeves: 'short' | 'long';
  lower: 'trousers' | 'dress'; lowerColor: string;
}
export type LookId = 'olive' | 'jersey' | 'floral' | 'black';
/** Original outfits inspired by the reference photos. No school badges or brand logos. */
export const LOOKS: Record<LookId, HumanLook> = {
  olive: { name: 'Olive tee', skin: '#b9835a', hair: 'curly', hairColor: '#1e1917', scarf: 'black', shirt: '#d3cfa4', panel: '#24262a', trim: '#24262a', sleeves: 'short', lower: 'trousers', lowerColor: '#3b3e45' },
  jersey: { name: 'White jersey', skin: '#c18a62', hair: 'fringe', hairColor: '#191615', scarf: 'black', shirt: '#f3f3f1', panel: '#22242a', trim: '#e2492f', sleeves: 'short', lower: 'trousers', lowerColor: '#212228' },
  floral: { name: 'Floral headscarf', skin: '#c08a66', hair: 'headscarf', hairColor: '#1b1716', scarf: 'floral', shirt: '#222126', panel: '#222126', trim: '#222126', sleeves: 'long', lower: 'dress', lowerColor: '#222126' },
  black: { name: 'Black headscarf', skin: '#c08a66', hair: 'headscarf', hairColor: '#1b1716', scarf: 'black', shirt: '#26262b', panel: '#2c55b0', trim: '#ef8fb4', sleeves: 'long', lower: 'trousers', lowerColor: '#25262b' },
};
export interface HumanConfig {
  id: HumanId; name: string; tagline: string;
  height: number; build: number; voice: number;
  look: LookId;
  bed: string;
  traits: { friendly: number; busy: number; tidy: number; dramatic: number; alert: number };
  /** Hour ranges and weighted activities. The planner picks inside the current range. */
  schedule: { from: number; to: number; acts: [Activity, number][] }[];
  lines: Record<LineKind, string[]>;
}
export type Activity = 'sleep' | 'eat' | 'cook' | 'tv' | 'phone' | 'stroll' | 'pet' | 'play' | 'tidy' | 'chat' | 'wash' | 'patrol' | 'desk' | 'relax' | 'feed';
export type LineKind = 'greet' | 'pet' | 'scold' | 'noise' | 'mess' | 'damage' | 'feed' | 'search' | 'found' | 'lost' | 'interrupt' | 'chaos' | 'call' | 'chat' | 'proud';

export const HUMANS: Record<HumanId, HumanConfig> = {
  fahim: {
    id: 'fahim', name: 'Fahim', tagline: 'Friendly, sometimes busy, always checking what that noise was',
    height: 1.7, build: 0.96, voice: 118, look: 'olive',
    bed: 'bedFahim', traits: { friendly: 1.3, busy: 1.3, tidy: 0.6, dramatic: 0.8, alert: 1.3 },
    schedule: [
      { from: 7, to: 9, acts: [['eat', 4], ['feed', 3], ['phone', 2], ['wash', 1]] },
      { from: 9, to: 13, acts: [['desk', 4], ['phone', 3], ['pet', 2], ['stroll', 2], ['chat', 1]] },
      { from: 13, to: 14, acts: [['eat', 5], ['chat', 2]] },
      { from: 14, to: 18, acts: [['desk', 3], ['phone', 2], ['play', 2], ['stroll', 2], ['pet', 2], ['relax', 1]] },
      { from: 18, to: 20, acts: [['eat', 4], ['feed', 2], ['tv', 2], ['chat', 2]] },
      { from: 20, to: 23, acts: [['tv', 6], ['phone', 2], ['pet', 2]] },
      { from: 23, to: 7, acts: [['sleep', 1]] },
    ],
    lines: {
      greet: ['Hey, little one!', 'There you are.', 'Hello, boss.'], pet: ['Who is a good cat?', 'So soft.', 'Okay, five more minutes.'],
      scold: ['Hey! Down, please.', 'Not the furniture!', 'I saw that.'], noise: ['What was that?', 'Did you hear something?', 'That did not sound good.'],
      mess: ['Juwan? We have a situation.', 'Oh no. Not again.'], damage: ['My poor sofa…', 'That was new!'], feed: ['Dinner is served!', 'Eat up, everyone.'],
      search: ['Where did you go?', 'Here, kitty kitty…', 'I know you are in here.'], found: ['Found you!', 'Aha! Gotcha.'], lost: ['Okay, I give up!', 'How do they do that?'],
      interrupt: ['I was reading that!', 'Yes, you are more important than my phone.'], chaos: ['This house is a circus.', 'Everybody calm down!'],
      call: ['Pss pss pss!', 'Come here!'], chat: ['Did you see what Tom did?', 'We need a bigger sofa.', 'Whose turn is it to feed them?'], proud: ['All sorted.', 'Good as new.'],
    },
  },
  dhilah: {
    id: 'dhilah', name: 'Dhilah', tagline: 'Caring, expressive and not amused by the curtains',
    height: 1.45, build: 0.9, voice: 225, look: 'floral',
    bed: 'bedDhilah', traits: { friendly: 1.6, busy: 0.8, tidy: 1.3, dramatic: 1.1, alert: 1 },
    schedule: [
      { from: 6.5, to: 9, acts: [['feed', 4], ['cook', 3], ['eat', 3], ['wash', 1]] },
      { from: 9, to: 13, acts: [['tidy', 4], ['play', 3], ['pet', 2], ['relax', 2], ['stroll', 1]] },
      { from: 13, to: 14.5, acts: [['cook', 3], ['eat', 4], ['chat', 1]] },
      { from: 14.5, to: 18, acts: [['play', 3], ['pet', 3], ['tidy', 3], ['phone', 2], ['stroll', 2], ['chat', 1]] },
      { from: 18, to: 20, acts: [['cook', 4], ['feed', 3], ['eat', 3]] },
      { from: 20, to: 22.5, acts: [['tv', 5], ['pet', 3], ['chat', 2], ['phone', 1]] },
      { from: 22.5, to: 6.5, acts: [['sleep', 1]] },
    ],
    lines: {
      greet: ['Hello, my darling!', 'Come here, sweetheart.', 'Oh, look at that face!'], pet: ['You are the softest thing.', 'I could do this all day.', 'Purr for me!'],
      scold: ['Excuse me! No claws!', 'That is not a scratching post!', 'We talked about this.'], noise: ['What are you all doing?', 'I heard that!', 'Please not the vase…'],
      mess: ['Juwan! Bring the mop!', 'Oh, the smell!'], damage: ['Who did this?!', 'I just fixed that!'], feed: ['Breakfast time, babies!', 'Fresh food for everyone.'],
      search: ['Sweetheart? Where are you?', 'Come out, come out!', 'Not behind here…'], found: ['There you are!', 'Peekaboo!'], lost: ['You win, clever thing!', 'I looked everywhere!'],
      interrupt: ['Oh! Hello to you too.', 'Fine, cuddles first.'], chaos: ['Family meeting. Now.', 'What is happening in this house?!'],
      call: ['Kitty kitty!', 'Who wants cuddles?'], chat: ['Have you seen the curtains?', 'Simba was on the fridge again.', 'They are so cute when they sleep.'], proud: ['There. Lovely again.', 'Much better.'],
    },
  },
  juwan: {
    id: 'juwan', name: 'Juwan', tagline: 'The professional cat mess cleaner. He did not apply for this job',
    height: 1.6, build: 1.08, voice: 150, look: 'jersey',
    bed: 'bedJuwan', traits: { friendly: 1, busy: 1, tidy: 2, dramatic: 2, alert: 1.2 },
    schedule: [
      { from: 7.5, to: 9.5, acts: [['eat', 3], ['patrol', 3], ['wash', 1]] },
      { from: 9.5, to: 13, acts: [['patrol', 4], ['phone', 2], ['tidy', 2], ['stroll', 2]] },
      { from: 13, to: 14, acts: [['eat', 4], ['phone', 1]] },
      { from: 14, to: 18.5, acts: [['patrol', 4], ['relax', 2], ['phone', 2], ['stroll', 2], ['pet', 1], ['chat', 1]] },
      { from: 18.5, to: 20, acts: [['eat', 4], ['patrol', 1], ['chat', 1]] },
      { from: 20, to: 23.5, acts: [['tv', 5], ['phone', 2], ['patrol', 1]] },
      { from: 23.5, to: 7.5, acts: [['sleep', 1]] },
    ],
    lines: {
      greet: ['Oh. It is you.', 'Keep those paws clean.', 'Do not even think about it.'], pet: ['Okay, you are cute. Do not tell anyone.', 'This changes nothing.'],
      scold: ['I JUST cleaned that!', 'You. Yes, you.', 'Do you know how long that took?'], noise: ['Please let that be nothing.', 'My mop senses are tingling.'],
      mess: ['WHY. Why me?!', 'Another one?! ANOTHER ONE?!', 'I studied for this?', 'My knees. My poor knees.'], damage: ['Not my department!', 'I clean. I do not sew.'], feed: ['Eat. Slowly. Over the bowl.'],
      search: ['I will find you. I always do.', 'Follow the paw prints…'], found: ['HA! Busted!', 'Nobody hides from Juwan!'], lost: ['Impossible!', 'They are ghosts. Ghosts!'],
      interrupt: ['That is MY mop!', 'Off! Off the wet floor!', 'I am working here!', 'Do you want to do it? Do you?'], chaos: ['I quit. I am joking. I cannot quit.', 'I need a holiday.'],
      call: ['Pss. Truce?'], chat: ['Twelve messes. TWELVE.', 'I dream about litter now.', 'They wait for me to finish. I swear.'], proud: ['Spotless. For ten seconds.', 'Beautiful. Nobody move.', 'And THAT is how it is done.'],
    },
  },
};
