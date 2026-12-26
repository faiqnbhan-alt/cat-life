# Multiplayer plan

Written 26 December 2026. This is a plan only. Nothing here is built or tested.

## Summary

- **What:** two or three friends play the three cats in one house. One player hosts and shares a room code.
- **How:** the host's device runs the game. Friends send their controls and receive what happens.
- **Connection:** one small relay on Cloudflare's free plan.
- **Cost:** $0 to start. The free plan stops working for the day when it runs out, it does not send a bill.
- **First step:** a two-cat walking test, separate from the live game. It answers the main unknown: does it feel smooth on a phone?

## What players see

1. **Host** chooses "Play with friends", loads a save or starts a new game, and gets a six-character code and a link.
2. **Friend** opens the link or types the code, then picks a free cat.
3. The computer plays any cat nobody picked.
4. If a friend leaves, the computer takes over that cat. If the host leaves, the room ends and the host's game is saved.

Rules for the first version:

- Three players at most, one per cat.
- No accounts, no typed names and no text chat. Players are shown as their cat, and talk with meows and a few ready-made emotes. This keeps it safe for children and stores no personal data.
- Rooms are private. There is no public list.
- The menu does not pause the house when friends are connected.

## How it works

| | Host | Friend |
| --- | --- | --- |
| Family, needs, chaos, missions | Runs them | Only shows them |
| Falling objects | Runs the physics | Shows positions from the host |
| Own cat | Runs it | Moves it at once, then corrects to the host's answer |
| Everyone else | Runs them | Drawn slightly in the past, so movement is smooth |
| Camera, sound, menus, language, quality | Own | Own |

**Why one host decides everything.** The other common method runs the same game on every device and only shares button presses. That needs identical results everywhere. This game uses random numbers on 89 lines in 15 files, so the devices would drift apart.

**Messages**

| Message | From | How often |
| --- | --- | --- |
| Controls: direction, run, jump, action | Friend | 20 times a second |
| Positions and poses of cats, people and moving objects | Host | 20 times a second |
| Events: something broke, a mess, a sound, EXP | Host | When they happen |
| The whole house | Host | Once, on joining. A messy save is about 10 KB |

The host checks every request. A friend can only control their own cat, and cannot send positions.

## What must change in the code

| Today | Lines / files | Change |
| --- | --- | --- |
| `world.cat` means "the" player's cat | 70 / 16 | Separate "my cat" (camera, display) from "a player's cat" (rules) |
| `isPlayer(id)` compares with one player | 46 / 8 | Check a list of players |
| `world.input` holds one set of controls | 11 / 7 | One set per cat |
| `world.progress` is one player's EXP and unlocks | 76 / 14 | Decide who earns what, see "Decisions" |
| Tutorial, stories, paw prints and hide and seek follow one cat | several | Host only at first |

Counts come from a text search, so they show the size of the job, not an exact list.

What already helps: rules are separate from graphics, characters are drawn from the world's data, events go through one place, and saving already packs the whole house into a small file.

New parts: `src/net/` (messages, host, friend, smoothing), a room screen in both languages, and a small `relay/` program that runs on Cloudflare. Single player must keep working with no connection and no added delay.

## Connection service

| Option | Matches codes | Works on strict networks | Free allowance | Catch |
| --- | --- | --- | --- | --- |
| **Cloudflare Durable Objects as a relay (recommended)** | Yes | Should, it uses normal secure web traffic | 100,000 requests and 13,000 GB-seconds a day | All messages pass through Cloudflare, which may add delay |
| PeerJS, direct between devices | Yes | No, its free relay ended in 2023 | Free shared server | Some friends could not connect at all |
| PeerJS with Cloudflare TURN | Yes | Yes | 1,000 GB, then $0.05 per GB | Two services, and a forum answer says a payment card is required |
| Metered Open Relay and signalling | Yes | Yes | 20 GB, 100 connections and 100,000 messages a month | Smaller limits, relies on one smaller company |

**Why the relay.** It is one part instead of two, and it should work the same at home, at school and on mobile data. Direct connections also show players' internet addresses to each other, and a relay does not. If the test shows too much delay, direct connections can be added later with the relay as the backup.

This changes my first suggestion, which was direct connections between devices.

## Costs

These use the published prices and my estimate of the traffic: 20 messages a second from each player.

| | Two players | Three players |
| --- | --- | --- |
| Messages reaching the relay | 40 a second | 60 a second |
| Billed requests, 20 messages count as 1 | 7,200 an hour | 10,800 an hour |
| Running time used | 450 GB-seconds an hour | 450 GB-seconds an hour |
| **Free play each day, all rooms together** | **about 13 hours** | **about 9 hours** |

| Situation | Cost |
| --- | --- |
| Testing, and playing with friends | $0 |
| Daily limit reached | $0. Multiplayer fails until 00:00 UTC (8 am in Malaysia). Single player is not affected |
| It becomes popular | $5 a month for the paid plan, which includes about 138 two-player hours. After that, roughly $1 for each extra 150 hours |
| Website | $0, stays on GitHub Pages |
| Own web address, optional | A yearly fee, not needed |

A paid plan can have a spending limit. I would not move to it without asking you.

**Someone else using up the allowance** is the main cost risk. The relay would accept only this website, limit rooms, players and message speed, and close idle rooms. These reduce misuse but cannot rule it out.

## Risks

| Risk | Plan |
| --- | --- |
| Delay makes the cat feel slow | The friend's own cat moves at once. Measured in stage 1 |
| Host's phone locks or the tab is hidden, so the house freezes | Show "Host is away", end the room after a minute. Recommend a computer as host |
| Slow phones have no speed to spare | A friend's device skips the family's thinking and the physics, which should help. Measured in stage 1 |
| Players on different versions | Check the version when joining and ask for a refresh |
| Single player breaks | All existing checks must still pass at every stage |

## Stages

Each stage ends with something you can try, and a decision to go on or stop.

1. **Walking test.** Two devices, one code, two cats in the house, on a separate test page. *Done when:* a phone and a laptop on different networks stay connected for 10 minutes, and we have measured delay, traffic and frame rate. *Stop if:* it feels bad to you and direct connections do not fix it.
2. **A shared house.** Objects, messes, family, needs, leaving and rejoining. *Done when:* both screens show the same house after 10 minutes of random play.
3. **Ready for friends.** Room screen, three players, EXP, saving, emotes, Bahasa Melayu, touch and controller. *Done when:* all old and new checks pass and you have played it with a friend.
4. **Friend hide and seek.** One player seeks as a cat while the others hide. This is a new mode, because only the family can seek today.

## Decisions for you

| Question | My suggestion |
| --- | --- |
| Who keeps EXP? | Each player keeps what their own cat earns, in their own save |
| Whose house and save? | The host's |
| Can friends do the family stories? | Not at first. The host leads them |
| Two or three players? | Build for three, test with two |

## What you would need to do

Create a free Cloudflare account yourself, before stage 1 goes online. I can build and test stage 1 on your laptop first without it. I believe the free plan needs no payment card, but I have not confirmed that, so check at sign-up.

## Not known yet

- Real delay between your devices and Cloudflare
- Whether strict school networks allow it
- How it runs on a real phone, which is still untested even in single player

## Sources

Read on 26 December 2026. Prices can change.

- [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- [Cloudflare TURN questions and pricing](https://developers.cloudflare.com/realtime/turn/faq/)
- [Forum: the TURN free tier needs a card](https://community.cloudflare.com/t/no-cc-turn-free-tier/846152)
- [PeerJS questions](https://peerjs.com/client/faq) and [the end of its free relay](https://github.com/orgs/peers/discussions/1172)
- [Metered Open Relay](https://www.metered.ca/tools/openrelay/)
