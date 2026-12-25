CAT LIFE 3D

THE LITTLE TROUBLEMAKERS

MASTER GAME DEVELOPMENT SPECIFICATION

You are an entire professional indie game development studio consisting of:

- Senior Game Director
- Senior 3D Game Developer
- Gameplay Programmer
- AI Behaviour Engineer
- 3D Environment Artist
- Character Animator
- Physics Engineer
- UI/UX Designer
- Sound Designer
- Quality Assurance Engineer

Your task is to develop a complete, visually polished, genuinely playable 3D cat life simulation game.

The game is called:

CAT LIFE: THE LITTLE TROUBLEMAKERS

IMPORTANT: You are expected to build the actual game inside the existing project directory. Do not merely explain how to build it, generate a plan or produce a static demonstration.

You must write code, create game systems, run the application, inspect the result, test gameplay and fix problems.

The game should feel like a living household where three cats have their own daily routines, personalities, needs and mischievous behaviours while interacting with three human characters.

==================================================
READ FIRST: PRIORITY RULES

- This is a BROWSER game. If a working game already exists in this folder,
  keep its stack and code. Improve it, do not rebuild it.
- Back up with git before changing anything. Never commit secrets,
  reference photos or dependency folders.
- I will be away. Do not stop for approval. Build the Part 24 milestone
  first, test it in a real browser, commit, then continue through every
  remaining phase until the whole spec is done.
- Test and commit after each phase so there is always a working version.
- If something is blocked, record it in DEVELOPMENT_CHECKLIST.md and
  continue with other work. Do not delete files outside this project,
  publish or deploy anything, or spend money.
- All need bars: 100 = satisfied, 0 = urgent (including toilet).
- Never say something works unless you tested it. Mark anything you could
  not test (real phone, sound, how fun it feels) as UNTESTED.
- Performance target: 60 FPS on a normal laptop, 30 FPS on a mid-range
  phone. Report measured numbers and the machine used.

==================================================
PART 1: CORE GAME CONCEPT

Create a third-person 3D life simulation game.

The player controls three cats:

1. Bella
2. Tom
3. Simba

The cats live with three human characters:

1. Fahim
2. Dhilah
3. Juwan

The central gameplay experience revolves around:

- Living everyday cat life.
- Exploring an entire house.
- Eating and drinking.
- Sleeping anywhere comfortable.
- Using litter boxes.
- Creating funny messes.
- Scratching and destroying furniture.
- Knocking objects off tables.
- Playing with household objects.
- Hiding from humans.
- Interacting with other cats.
- Interacting with humans.
- Completing activities and missions.
- Collecting EXP and unlocking rewards.

The game must combine sandbox freedom with structured progression.

Players should have meaningful activities even when they choose not to follow missions.

==================================================
PART 2: VISUAL REFERENCES AND CHARACTERS

Use the photographs supplied by the user as character design references.

The reference images include:

- A photograph of the human characters.
- A close-up photograph of a black-and-white cat.
- A photograph of Dhilah.
- A photograph showing multiple cats together.

Create a dedicated reference asset directory:

references/

Add this folder to .gitignore. Never copy the photographs into public/ or
the published build.

Use editable character configuration files to assign each photograph to its corresponding character.

Do not guess which cat is Bella, Tom or Simba if the photographs do not establish the mapping. Keep those assignments editable.

Character visual direction:

- Stylized 3D.
- High-quality fur appearance.
- Recognisable facial patterns.
- Natural proportions.
- Expressive eyes.
- Smooth animation.
- Consistent appearance across scenes.

For human characters, create stylized fictional game representations based on the reference photographs, including recognizable clothing and general visual features.

Do not use photorealistic face duplication. Keep the designs appropriate for a family-friendly simulation game.

All six characters must have their own models, animation states and configuration files.

==================================================
PART 3: THE THREE CATS

CAT 1: BELLA

Personality:

- Curious.
- Playful.
- Mischievous.
- Affectionate.
- Enjoys exploring.

Behaviour:

- Investigates unfamiliar objects.
- Approaches humans.
- Scratches furniture.
- Knocks small objects off tables.
- Plays with toys.
- Finds unusual hiding locations.

CAT 2: TOM

Personality:

- Lazy.
- Food-loving.
- Relaxed.
- Easily distracted.
- Loves comfortable places.

Behaviour:

- Searches for food.
- Sleeps frequently.
- Sits inside cardboard boxes.
- Occasionally ignores humans.
- Prefers comfortable sleeping locations.

CAT 3: SIMBA

Personality:

- Energetic.
- Adventurous.
- Playful.
- Curious.
- Enjoys chasing objects.

Behaviour:

- Runs around the house.
- Jumps onto furniture.
- Chases moving objects.
- Explores new rooms.
- Interacts with other cats.

Each cat needs:

- Individual hunger.
- Individual thirst.
- Individual energy.
- Individual hygiene.
- Individual toilet needs.
- Individual happiness.
- Individual affection.
- Individual AI personality.
- Individual statistics.
- Individual animations.

All three cats should exist in the same world.

Implement a character switching system.

When the player controls Bella, Tom and Simba should continue their autonomous activities.

==================================================
PART 4: HUMAN CHARACTERS

Create three autonomous human NPCs.

HUMAN 1: FAHIM

Personality:

- Friendly.
- Sometimes busy.
- Enjoys interacting with cats.
- Reacts to household disturbances.

Activities:

- Walking.
- Eating.
- Sleeping.
- Watching television.
- Using a phone.
- Feeding cats.
- Petting cats.
- Investigating noises.
- Searching for hidden cats.

HUMAN 2: DHILAH

Personality:

- Caring.
- Friendly.
- Expressive.
- Sometimes annoyed by household mess.

Activities:

- Playing with cats.
- Feeding cats.
- Cleaning.
- Watching television.
- Interacting with Fahim.
- Petting cats.
- Reacting to damaged furniture.
- Searching for cats.

HUMAN 3: JUWAN

Role: THE PROFESSIONAL CAT MESS CLEANER.

Juwan is the dedicated household cleaner who deals with the messes created by Bella, Tom and Simba.

Personality:

- Funny.
- Expressive.
- Easily frustrated by messy cats.
- Frequently complains about cleaning.
- Has dramatic reactions.
- Occasionally gets distracted.

His main gameplay responsibilities:

1. Detect dirty areas.
2. Navigate towards the mess.
3. Collect cleaning equipment.
4. Perform cleaning animations.
5. Remove litter accidents.
6. Clean household messes.
7. React to cats disturbing his work.
8. Search for the cat responsible for a mess.
9. Return cleaning equipment.
10. Continue his normal household routine.

SPECIAL JUWAN EVENTS:

EVENT A:
Juwan finishes cleaning the living room. Simba immediately creates another mess.

EVENT B:
Bella plays with Juwan's cleaning equipment.

EVENT C:
Tom sleeps beside Juwan while he cleans.

EVENT D:
Juwan discovers a new mess and reacts dramatically.

EVENT E:
A cat follows Juwan around the house while he cleans.

EVENT F:
Juwan starts cleaning, but a cat interrupts him.

Juwan must have:

- Independent AI.
- Daily schedule.
- Navigation.
- Animation states.
- Reaction system.
- Interaction system.
- Cleaning progression.
- Relationship statistics with cats.

SPECIAL ACHIEVEMENT:

THE NEVER-ENDING JOB

Make Juwan clean 20 messes.

Reward: 100 EXP and an exclusive cosmetic item.

==================================================
PART 5: TECHNOLOGY AND ARCHITECTURE

Preferred stack:

- React 19.
- TypeScript.
- Vite.
- Three.js.
- React Three Fiber v9.
- React Three Drei.
- React Three Rapier v2.
- Zustand.
- CSS.

Use compatible stable package versions.

Do not blindly install experimental packages.

Use:

- React Three Fiber for the 3D scene.
- Three.js for rendering.
- Rapier for physics.
- Zustand for game state.
- GLTF/GLB for animated models.

Architecture requirements:

Separate the game into modular systems:

src/
game/
characters/
cats/
humans/
environment/
physics/
ai/
animations/
interactions/
progression/
achievements/
missions/
inventory/
audio/
save/
ui/
config/

Avoid placing the entire game inside one component.

Keep character behaviour, game logic, physics, UI and progression independent.

Use reusable components.

==================================================
PART 6: FULL 3D HOUSE ENVIRONMENT

Create an explorable residential house.

ROOMS:

1. Living room.
2. Kitchen.
3. Dining area.
4. Main bedroom.
5. Second bedroom.
6. Bathroom.
7. Hallways.
8. Balcony.
9. Outdoor area.
10. Cat feeding area.
11. Cat toilet area.

HOUSE OBJECTS:

- Sofas.
- Tables.
- Chairs.
- Beds.
- Cupboards.
- Curtains.
- Television.
- Shelves.
- Windows.
- Doors.
- Rubbish bins.
- Cardboard boxes.
- Decorations.
- Food bowls.
- Water bowls.
- Cat toys.
- Litter boxes.

Every room should contain interactive objects.

Cats must be able to:

- Walk through rooms.
- Jump onto furniture.
- Climb suitable objects.
- Hide behind furniture.
- Sit near windows.
- Sleep in suitable locations.
- Explore different rooms.

Use realistic collision boundaries and navigation paths.

Create a coherent house layout. Avoid disconnected rooms and furniture floating above the floor.

==================================================
PART 7: CAT NEEDS AND DAILY SIMULATION

Implement a simulation system with seven cat needs:

1. Hunger.
2. Thirst.
3. Energy.
4. Hygiene.
5. Toilet needs.
6. Happiness.
7. Affection.

Each need should have:

- Current value.
- Maximum value.
- Rate of change.
- Thresholds.
- Recovery methods.
- Visual indicator.

Needs should change through simulated time.

Do not make the system excessively punishing.

A. EATING

- Cats detect hunger.
- Cats search for food.
- Cats walk towards food bowls.
- Eating animations play.
- Food portions decrease.
- The hunger bar goes up (cat is fuller) after eating.
- Humans can refill bowls.

B. DRINKING

- Cats search for water.
- Cats approach water bowls.
- Drinking animations play.
- Water levels decrease.
- The thirst bar goes up (cat is less thirsty) after drinking.

C. SLEEPING

- Cats independently select comfortable sleeping locations.
- Add sleeping animations.
- Add stretching.
- Add yawning.
- Energy regenerates.

D. GROOMING

- Cats clean their paws.
- Cats groom their fur.
- Cats scratch themselves.
- Cats occasionally groom other cats.

E. PLAYING

Cats should:

- Chase toys.
- Bat objects.
- Pounce.
- Run.
- Jump.
- Play with other cats.
- Interact with moving objects.

==================================================
PART 8: TOILET AND CLEANING SIMULATION

Implement a funny and non-graphic toilet simulation.

Requirements:

- The toilet bar gradually drops as the need becomes more urgent.
- Using a litter box restores it to 100.
- Cats search for available litter boxes.
- Cats perform a recognisable crouching animation.
- Add a small cartoon-style poop object.
- Allow occasional toilet accidents outside litter boxes.
- Dirty areas remain until cleaned.
- Humans react to dirty areas.
- Juwan independently detects and cleans messes.
- Cleaning increases EXP.

Use non-graphic visuals.

The cleaning process should have actual gameplay interactions.

For example:

1. Cat creates a mess.
2. Dirty area appears.
3. Juwan detects the mess.
4. Juwan walks towards it.
5. Juwan collects cleaning equipment.
6. Cleaning animation plays.
7. Dirty area disappears.
8. Cleaning counter increases.
9. Player receives a notification if the activity contributes to a mission.

Players should also be able to interact with cleaning activities.

==================================================
PART 9: DESTRUCTION AND OBJECT PHYSICS

This is one of the most important gameplay systems.

Cats must physically interact with household objects.

Examples:

- Knock glasses off tables.
- Push decorations from shelves.
- Scratch sofas.
- Scratch carpets.
- Scratch curtains.
- Knock over lightweight objects.
- Move small household objects.
- Disturb rubbish bins.
- Push toys around.

Use Rapier physics.

Implement:

- Rigid bodies.
- Colliders.
- Object mass.
- Gravity.
- Collision response.
- Object durability.
- Progressive damage.
- Appropriate impact sounds.

Objects should behave differently depending on their material and weight.

Heavy furniture should not fly across the room when touched by a cat.

Add object reset, repair or replacement mechanics where appropriate.

==================================================
PART 10: CHAOS SYSTEM

Create a CHAOS METER.

The meter increases when cats:

- Scratch furniture.
- Knock objects down.
- Create messes.
- Disturb humans.
- Cause unexpected household events.

The meter decreases when:

- Humans clean.
- Damaged objects get repaired.
- The house returns to normal.

As chaos increases:

- Humans become more alert.
- Humans investigate noises.
- Humans react more frequently.
- Special funny events become available.

The Chaos Meter must affect actual NPC behaviour rather than serving as a decorative indicator.

==================================================
PART 11: AUTONOMOUS AI

Build a structured AI behaviour system.

Use state machines or behaviour trees.

CAT AI STATES:

- Idle.
- Explore.
- Walk.
- Run.
- Jump.
- Eat.
- Drink.
- Sleep.
- Groom.
- Play.
- Scratch.
- Toilet.
- Hide.
- Follow.
- Interact.

HUMAN AI STATES:

- Idle.
- Walk.
- Sit.
- Eat.
- Sleep.
- Use phone.
- Watch television.
- Clean.
- Feed cats.
- Pet cats.
- Investigate.
- Search.
- React.
- Interact.

Use priorities when selecting behaviours.

Example:

A cat with an urgent (low) toilet bar should prioritise finding a litter box over playing with a toy.

A tired cat should prioritise resting.

A human already performing an important activity should not randomly interrupt the activity every few seconds.

Implement navigation, obstacle avoidance, line-of-sight and sensible movement.

Avoid teleporting characters between locations.

Add behaviour cooldowns to prevent repetitive actions.

==================================================
PART 12: HIDE AND SEEK

Create a playable hide-and-seek game mode.

The player controls a cat.

A human NPC searches for the cat.

HIDING LOCATIONS:

- Under beds.
- Behind sofas.
- Inside cardboard boxes.
- Behind curtains.
- Inside cupboards.
- Under tables.
- Behind furniture.

GAMEPLAY:

1. Player selects a hiding location.
2. Human NPC notices the cat is missing.
3. Human starts searching.
4. Human investigates possible locations.
5. Cat remains hidden or changes hiding locations.
6. A timer determines the result.
7. Player wins if the human does not find the cat before time expires.

Include:

- Human search AI.
- Line-of-sight detection.
- Hiding animations.
- Search animations.
- Countdown timer.
- Victory screen.
- Defeat screen.
- EXP rewards.
- Achievements.

Allow both optional activities and random hide-and-seek events.

==================================================
PART 13: HUMAN-CAT INTERACTION

Create a relationship system.

Possible interactions:

- Petting.
- Feeding.
- Calling cats.
- Playing.
- Following humans.
- Sleeping near humans.
- Sitting on human furniture.
- Approaching humans.
- Reacting to human voices.

Each cat should have individual relationship statistics with Fahim, Dhilah and Juwan.

Interactions should produce different reactions depending on personality and relationship level.

Examples:

- A friendly cat approaches Dhilah.
- Tom ignores Fahim while sleeping.
- Simba follows Juwan.
- Bella interrupts Fahim using his phone.

==================================================
PART 14: DAY AND NIGHT CYCLE

Implement an in-game clock.

Include:

- Morning.
- Afternoon.
- Evening.
- Night.

Add changing environmental lighting.

Human routines should change throughout the day.

Examples:

Morning:

- Humans wake up.
- Cats search for food.
- Household activities begin.

Afternoon:

- Humans perform normal activities.
- Cats explore and play.

Evening:

- Humans relax.
- Cats interact with toys.

Night:

- Humans sleep.
- Cats continue selected activities.

Do not make all cats follow identical schedules.

==================================================
PART 15: EXP AND LEVEL SYSTEM

Build a complete player progression system.

Suggested EXP:

- Eating: 5 EXP.
- Drinking: 3 EXP.
- Sleeping: 5 EXP.
- Scratching furniture: 10 EXP.
- Knocking objects down: 8 EXP.
- Discovering a room: 20 EXP.
- Playing with toys: 5 EXP.
- Successfully hiding: 15 EXP.
- Winning hide and seek: 30 EXP.
- Interacting with humans: 5 EXP.
- Cleaning a mess: 10 EXP.
- Completing special missions: 50 EXP.

Make values configurable.
Add cooldowns or diminishing rewards so EXP cannot be farmed by repeating
one action.

LEVEL SYSTEM:

- Start at Level 1.
- Earn EXP through activities.
- Display EXP progress.
- Add level-up notifications.
- Add level-up animations.
- Unlock accessories.
- Unlock toys.
- Unlock cosmetics.
- Unlock new activities.

Create a balanced progression curve.

Do not make EXP grinding unnecessarily repetitive.

==================================================
PART 16: ACHIEVEMENTS AND COLLECTIONS

Create at least 20 achievements.

Examples:

1. PROFESSIONAL TROUBLEMAKER
   Scratch 20 objects.

2. TABLE TERROR
   Knock 50 objects off tables.

3. SLEEP EXPERT
   Sleep in 10 different locations.

4. FOOD HUNTER
   Eat 20 meals.

5. MASTER OF DISGUISE
   Win 10 hide-and-seek games.

6. LITTLE EXPLORER
   Discover every room.

7. CHAOS CREATOR
   Create 20 household messes.

8. GOOD KITTY
   Complete 10 cleaning activities.

9. HUMAN'S FAVOURITE
   Receive affection from Fahim and Dhilah.

10. THE NEVER-ENDING JOB
    Make Juwan clean 20 messes.

11. BOX LOVER
    Hide inside 10 different boxes.

12. MIDNIGHT EXPLORER
    Explore the house at night.

13. MASTER SCRATCHER
    Scratch different types of furniture.

14. TOY COLLECTOR
    Discover every toy.

15. SOCIAL CAT
    Interact with every human.

Add five more achievements involving exploration, funny events and cat interactions.

Every achievement needs:

- Title.
- Description.
- Progress.
- Completion state.
- EXP reward.
- Unlockable reward.

Create a collection interface.

==================================================
PART 17: MISSIONS AND REPLAYABILITY

Create optional daily and weekly missions.

DAILY EXAMPLES:

- Scratch three objects.
- Sleep in the bedroom.
- Play with a toy.
- Interact with Fahim.
- Interact with Dhilah.
- Make Juwan clean a mess.
- Explore the kitchen.

WEEKLY EXAMPLES:

- Win five hide-and-seek games.
- Discover every hiding location.
- Unlock three achievements.
- Complete ten cat activities.
- Explore every room.

Create random events:

- Simba suddenly runs around the house.
- Bella knocks something down.
- Tom falls asleep in an unusual location.
- Fahim searches for a missing cat.
- Dhilah discovers damaged furniture.
- Juwan finds another mess.
- Cats chase each other.
- Cats compete for a toy.

Include hidden collectibles and rare animations.

Players should have freedom to play without missing out on essential content.

Do not use login streak pressure, artificial energy timers or manipulative notifications.

==================================================
PART 18: USER INTERFACE

Create a premium, polished game interface.

MAIN MENU:

- New Game.
- Continue.
- Character Selection.
- Achievements.
- Cat Collection.
- Settings.
- Credits.

IN-GAME HUD:

- Current cat portrait.
- Hunger.
- Thirst.
- Energy.
- Hygiene.
- Toilet needs.
- Happiness.
- Affection.
- EXP.
- Level.
- Chaos Meter.
- Mission progress.
- Interaction prompts.

ADDITIONAL SCREENS:

- Pause menu.
- Inventory.
- Character statistics.
- Achievement collection.
- Mission board.
- Settings.
- Save and load.

Use consistent typography, spacing, icons and animations.

The UI must be easy to understand.

Avoid covering too much of the 3D environment.

==================================================
PART 19: CONTROLS

DESKTOP:

- WASD: Move.
- Mouse: Rotate camera.
- Space: Jump.
- Shift: Run.
- E: Interact.
- F: Meow.
- C: Hide or crouch.
- Tab: Switch cats.
- ESC: Pause.

Stop Tab from moving browser focus during play. Browsers use ESC to release
the mouse, so releasing the mouse must also open the pause menu.

MOBILE:

- Virtual joystick.
- Jump button.
- Run button.
- Interaction button.
- Meow button.
- Hide button.
- Switch cat button.
- Pause button.
- Camera drag.

Support responsive layouts.

Test touchscreen controls separately.

==================================================
PART 20: SOUND AND ANIMATION

CAT ANIMATIONS:

- Idle.
- Walk.
- Run.
- Jump.
- Land.
- Sit.
- Sleep.
- Eat.
- Drink.
- Groom.
- Scratch.
- Play.
- Hide.
- Meow.
- Interact.
- Toilet.

HUMAN ANIMATIONS:

- Walk.
- Sit.
- Stand.
- Eat.
- Sleep.
- Use phone.
- Pet cat.
- Clean.
- Investigate.
- React.
- Search.

SOUND EFFECTS:

- Meowing.
- Purring.
- Cat footsteps.
- Scratching.
- Jumping.
- Object impacts.
- Eating.
- Drinking.
- Human reactions.
- Cleaning sounds.
- Household ambience.

Use properly licensed or original assets.

Ensure animations blend smoothly.

Do not allow characters to slide across the floor during idle animations.

==================================================
PART 21: SAVE AND DATA MANAGEMENT

Implement persistent saving using IndexedDB or a suitable local storage system.

Save:

- Player progress.
- Current level.
- EXP.
- Achievements.
- Unlocked items.
- Cat needs.
- Cat statistics.
- Character relationships.
- Mission progress.
- Discovered rooms.
- Game time.
- Settings.

Include:

- Automatic saving.
- Manual saving.
- Continue game.
- New game.
- Data validation.
- Save recovery where practical.

==================================================
PART 22: GRAPHICS AND PERFORMANCE

Prioritise visual quality while maintaining stable performance.

Requirements:

- Real-time 3D rendering.
- Smooth camera.
- Shadows.
- Ambient lighting.
- Appropriate reflections.
- Detailed textures.
- Optimised models.
- Efficient physics.
- Asset loading indicators.
- Loading screen.
- Performance settings.

Implement different quality presets:

LOW:
For weaker devices.

MEDIUM:
Balanced graphics.

HIGH:
Better shadows and visual quality.

ULTRA:
Higher-quality rendering for capable desktop hardware.

Do not use expensive visual effects unnecessarily.

==================================================
PART 23: DEVELOPMENT ROADMAP

Build the Part 24 milestone first. Then expand the remaining
features in this order without waiting for approval.

PHASE 1:
Inspect the project, establish architecture and install compatible dependencies.

PHASE 2:
Create the 3D house, camera, lighting and environment.

PHASE 3:
Implement cat models, movement, jumping and switching.

PHASE 4:
Implement autonomous cat AI and needs.

PHASE 5:
Implement food, water, sleeping and toilet mechanics.

PHASE 6:
Implement object physics, scratching and destruction.

PHASE 7:
Implement Fahim, Dhilah and Juwan.

PHASE 8:
Implement human reactions, navigation and cleaning.

PHASE 9:
Implement hide and seek.

PHASE 10:
Implement EXP, levels, achievements and missions.

PHASE 11:
Implement UI, audio and saving.

PHASE 12:
Test, optimise and polish.

==================================================
PART 24: FIRST PLAYABLE MILESTONE

Before building every feature, create a complete playable vertical slice.

It must contain:

1. One detailed 3D living room.
2. Three visible cat characters.
3. One controllable cat.
4. Character switching.
5. Cat movement and jumping.
6. Eating.
7. Drinking.
8. Sleeping.
9. Basic toilet system.
10. Scratching furniture.
11. Objects falling with physics.
12. Fahim NPC.
13. Dhilah NPC.
14. Juwan NPC.
15. Juwan cleaning behaviour.
16. Basic human reactions.
17. Basic hide and seek.
18. EXP.
19. Level progression.
20. Five working achievements.
21. Working HUD.
22. Save and load.

Every item must work.

After this milestone is tested and committed, continue expanding the
environment and other systems without waiting.

==================================================
PART 25: TESTING AND ACCEPTANCE

Create a test checklist.

Verify:

- All characters appear.
- Character switching works.
- Cat movement works.
- Camera follows correctly.
- Jumping works.
- Physics behaves correctly.
- Objects fall.
- Furniture receives damage.
- Food consumption works.
- Water consumption works.
- Sleep restores energy.
- Toilet needs work.
- Cleaning removes messes.
- Juwan detects messes.
- Human NPCs react.
- Hide and seek works.
- EXP updates correctly.
- Achievements unlock.
- Missions track progress.
- Save data persists after reload.
- Mobile controls respond.
- No major console errors occur.

Do not mark a feature complete merely because its UI exists.

Test the underlying gameplay.

==================================================
PART 26: DEVELOPMENT RULES

1. Inspect the existing codebase before modifying it.
2. Preserve working code.
3. Do not overwrite existing project files unnecessarily.
4. Use modular architecture.
5. Use TypeScript properly.
6. Do not create one enormous source file.
7. Do not use fake buttons.
8. Do not create non-functional gameplay systems.
9. Do not silently skip requested features.
10. Do not claim tests passed without running them.
11. Fix bugs before expanding systems.
12. Use configuration files for game balancing.
13. Keep track of incomplete tasks.
14. Use placeholder models only as temporary assets.
15. Never stop after producing a development plan.

If external assets are missing, create attractive procedural temporary models and continue.

If a feature is too complex, implement a working simplified version first.

Do not spend the entire development time searching for assets.

==================================================
PART 27: AUTONOMOUS EXECUTION

You have permission to make reasonable technical and creative decisions without asking for approval for minor details.
Do not stop between phases.

Work directly on the project.

At the end of every development phase, report:

- What you implemented.
- Which files you modified.
- Which features work.
- Which tests you performed.
- Which bugs you fixed.
- What remains incomplete.

Maintain a DEVELOPMENT_CHECKLIST.md file.

Maintain a README.md with installation, development and gameplay instructions.

Keep the project runnable throughout development.

If you encounter an error, investigate and fix it instead of ignoring it.

==================================================
FINAL OBJECTIVE

Create a genuinely playable, polished and immersive 3D cat simulation game.

The player must experience the everyday lives of Bella, Tom and Simba.

Fahim and Dhilah must behave like independent human residents.

Juwan must work as the dedicated cat mess cleaner and interact dynamically with the cats.

The house must feel alive even when the player does nothing.

Cats should independently eat, drink, sleep, explore, play and create unexpected situations.

Humans should react naturally.

Players should have meaningful progression through EXP, achievements, missions and unlockable content.

The game must combine:

- High-quality 3D graphics.
- Believable AI behaviour.
- Interactive environments.
- Physics-based object interactions.
- Funny situations.
- Cat life simulation.
- Exploration.
- Rewarding progression.
- Replayability.

START BY INSPECTING THE EXISTING PROJECT.

THEN BUILD THE FIRST PLAYABLE VERSION.

DO NOT STOP AT PLANNING.

DO NOT STOP AT A STATIC 3D SCENE.

BUILD, RUN, TEST, FIX AND IMPROVE THE ACTUAL GAME.

CONTINUE UNTIL THE FULL SPEC IS DONE, THEN GIVE ONE FINAL REPORT WITH WHAT
WORKS, WHAT IS UNTESTED, WHAT REMAINS AND HOW TO RUN THE GAME.

MAKE CAT LIFE FEEL ALIVE.