# Operations

> **Status: 29 December 2026.** The battle half's missions ([#225](https://github.com/luismlorenzana/uma-cyberpunk/issues/225)),
> from the canon's `games/cyberpunk/battle.md`, `games/cyberpunk/power.md` and `pages/combat.md`, and the battle spec's
> sections 3, 5 and 6 ([definition.md](rpg/definition.md)). The rules are in
> [`packages/rules/battle`](../packages/rules/battle/README.md) ([#290](https://github.com/luismlorenzana/uma-cyberpunk/issues/290)),
> and the screens around them in the app ([#291](https://github.com/luismlorenzana/uma-cyberpunk/issues/291)).

## The short answer

- **Operations are where the fights are:** missions on boards with height, cover, props and terminals. They're never on
  the calendar: no fight costs a day, names a day or has a deadline in days.
- **A mission has one objective,** from the canon's seven: defeat them all, defeat the leader, free the leader, reach a
  place, hold, escort, or hack.
- **Each one is a real fight.** Waiting loses, and so does running straight at the goal. A careful player wins about three
  times in four on Standard.
- **Before it:** the brief, then who goes and the plan. **During it:** the Captain's two Orders. **After it:** what came home,
  and rigs mended and built for the next one.
- **When ten go together,** it's two fives on two linked boards. What the first five manage changes the second board.
- **The party chat opens it.** Operations, and Act I, open when a party's chat is done (the canon's `pages/bonds.md`).

## The seven objectives

The canon's list (`games/cyberpunk/battle.md`, "A mission"), each as a goal the rules know. Section 6 of the definition says
how an objective is made to matter: a second way in, a count, guards who turn, a board that changes.

| The canon's objective | Goal | Won when | Lost when | What keeps it a fight |
|---|---|---|---|---|
| **Defeat all** | `clear` | Nobody of theirs is left standing, and nobody's still coming | The count runs out, or all five are down | More of them arrive by round three, and a lead voice makes the Chorus answer |
| **Defeat the leader** | `beat` | She kneels, or leaves | The count runs out, or all five are down | Her big attack, and her way at half Core |
| **Free the leader** | `rescue` | Her Collar's open, and she's walked out | She's hurt, or marched to the end of her route | The escort won't leave her back, and the next shift comes |
| **Reach** | `reach` | One of yours is on the place, and nobody of theirs who can move is beside her | The count runs out, or all five are down | The short way is shut, and opens from a terminal. Guards stand in the long way, and walking past one stops you |
| **Hold** | `hold` | It's still standing when the count ends | It breaks, or all five are down | A second way in opens behind you |
| **Escort** | `escort` | She gets to the way out | She's hurt, the count runs out, or all five are down | She only walks, and she's every foe's first choice |
| **Hack** | `hack` | The terminal's been worked enough times | The count runs out, or all five are down | Only a Deck works it, and from close. Whoever's working it is who they go for |

- **One rule for "someone you bring":** a woman you escort, and a Collared woman once she's free, are both yours to walk, and
  do nothing else. Nobody joins a strike on them, and their Core counts as their own.
- **Working a terminal** takes a Deck's whole turn and one Charge, standing beside it. It's never a roll: the forecast says
  how many more it needs. If everybody of theirs is down, the job's as good as done.

## The first release's boards

About thirty boards made by hand, each used several ways, is the definition's aim (section 6). The first release has these,
one for each fight in the first release's chapters, where every party plays the golden campaign's (uma-platform's
`packages/stand-in-story`, "The campaign"). A chapter's fight is `<chapter>/road` or `<chapter>/objective`.

| Chapter | Its road | Its objective |
|---|---|---|
| **The strike** (Act I) | **The sweep** · defeat all | **The dry lock** · hold |
| **The freed** (Act I) | **The roofs** · reach | **The cage car** · free the leader |
| **The lieutenant** (Act I) | **The relay** · hack | **Her people's lead fight** ([foes.md](foes.md)) · defeat the leader |
| **The crossing** (Act III, a pair) | The sweep, at Mark 3 | **The gate, then the far side** · hack, then escort, on two linked boards |
| **The expedition** (Act III, a pair) | The relay, at Mark 3, with more of them in rounds four and five | **The approach, then the conductor** · defeat all, then defeat the leader, on two linked boards |
| **A home's capital** (Act II, an Operation) | The roofs | **Its capital** · defeat the leader, with a keel ship over it ([foes.md](foes.md)) |
| **A home's node** (Act IV, an Operation) | The sweep, at Mark 3 | **Its outer Queen** · defeat the leader |
| **The finales** (Act IV, the game's, Operations) | The relay, then the sweep, at Mark 3 | **An inner Queen in the Concord, then an outer Queen in the Hush** · defeat the leader ([foes.md](foes.md)) |

- **The sweep:** a yard on three levels, with a gantry along the back. A lead voice, two of the Chorus and a rifle up high (a
  fourth of the Chorus on Hard), two more at the start of round three, and a barrel of oil where they bunch.
- **The roofs:** a mast on the far roof, two levels up. A door shuts the stair, and opens from a terminal in the street, which
  a Deck can throw from four tiles off. A turret on the mast, a guard at the top of the stair and one on the bridge. The long
  way round, over the near roof, is open, and slow.
- **The cage car:** Shift change's platform at another hour, with all five of yours: three more guards, and the relief in
  round three.
- **The relay:** a terminal in the middle of the yard, with a sniper on the high side and soldiers coming in from both ends.
  It takes four goes, and a heavy on the gantry winds up a shell on it in round three: step away, or break her gun.
- **Her people's lead fight:** each of the ten peoples has her Lieutenant's own board ([foes.md](foes.md)). Only a fight with no
  named foe falls back to the challenge.
- **Act III's boards** are at Mark 3, as the act's parts are (definition section 8).

## Two linked boards

The canon's Act III sends a pair's ten together, as two fives on two linked boards (`games/cyberpunk/power.md`, "The grid";
definition section 3, RG5). Each five is chosen at the briefing, and nobody is on both.

| | The first five | What changes the second board |
|---|---|---|
| **The crossing** | Work the gate's lock | Worked, one of the garrison went back to the lock, and the way through the gate is clear. If they put the lights out as well, the far side starts dark for a round and a half |
| **The expedition** | Clear the approach | Cleared, the Herald's second wave never comes. If they put current through the gantry as well, the second five start with a Charge more each |

- **The first board always ends.** Won or lost, the second five go in, and the second board is the one the chapter needs.
  Losing the first costs only what it would have given.
- **The rules keep it as data:** what the first five managed (won or not, which terminals they threw, whom they beat, what
  they found) is part of the second board's terms, so the second fight plays back the same from the save.

## Before and after

| Step | What happens | Where |
|---|---|---|
| **The brief** | One screen: the pack's line for it, the objective, and what it costs in Morale | `brief/<n>` from the pack, six of them round the boards, or the board's own line where the pack has none |
| **The five** | Her party's five, or for a pair her party first and her sister party second. Tap two to swap their seats, and with them their rigs. Nobody is ever too tired to go | The briefing |
| **The plan** | Where to land: each board has two landings, named by the side each is on. On either, you drop each of the five on one of its marked tiles, seeing the whole board first: five to start with, one more at each of the crew level's eight landing steps, two more with the Flight deck (definition section 3, "Where they come down") | The briefing |
| **The rigs** | The Hangar, a tap from the briefing: five rigs, five slots and the Chip once it's open, each weighed against what she can carry, and what's come home from the fights before on the shelves. Each starts in the rig she last went out in, and every choice here saves as it's made | The briefing |
| **The stop** | Inside an Operation, from its second board on: what each of them brings cracked from before, and its one repair stop, the ship's or the ground's (definition section 3) | The briefing |
| **The fight** | Two Orders, free, on any of your turns | The board |
| **After** | Two parts kept from what you left whole, your choice when there are more, and what was fetched besides. Every limb mended free, but inside an Operation what broke goes on to its next board cracked (definition section 3, "What carries"). The pack's `board/<n>` says what the place looks like after a win, and its `hint/<n>` is a hint after a loss | The end of the fight |
| **The bond bar** | Each Heroine's Morale is on her seat at the briefing. Under a third, she needs time aboard: she still goes, at her base | The briefing |

- **Morale is paid after,** and the briefing says how much, by the mission's kind: 10 for a short mission (a chapter's road, a
  contract), 15 for a standard one (a first-act objective), and 25 for each board of an Operation's objective, both of a pair's linked
  boards included (definition sections 3 and 11, `kinds.test.ts`).
- **Losing costs nothing lasting** (`games/cyberpunk/battle.md`, "Never in Cyberpunk"): rewind, start again, or back to the
  ship. A lost mission never takes a Heroine, a bond, a day or a thing she found.

## Contracts

Short boards you can take from the ship's deck as often as you like, once a party's aboard (definition section 3, "Short";
[#307](https://github.com/luismlorenzana/uma-cyberpunk/issues/307)). None of them has to be done, and each time one's won the next is
its next twist, round and round (`Mission.variations`, `twisted`): more of them, the ground moved, other salvage. They pay what any
board does: whatever's on it worth fetching. They're built of what section 5 says a contract teaches, oil, water and live wires, and
each has something the rules have that no story board stood on:

| Contract | The board | What's new on it |
|---|---|---|
| `contract-scrapyard` | A yard of scrap, oil on the ground and a cut cable live in it. Clear it | Two **Mutes walking a beat**, a stop a turn and round again, and whoever's in reach of where one stops gets it. A **lift** at the side takes whoever's on it up to the high ledge |
| `contract-hold` | A cargo hold on one of their ships, catwalks either side. Bring the quartermaster down | An **airlock**: thrown, its **vacuum** drags everybody in its line two tiles toward it. Two Mutes guard her |
| `contract-tanks` | A tank farm, water on the low ground and grating that carries current like water. Clear it | A switch that puts it all **live** for a round, and a Mute walking its beat across the wet |

They're short: won inside five rounds, and the Captain gives two Orders on them as on any mission
([#394](https://github.com/luismlorenzana/uma-cyberpunk/issues/394)). Measured over 16 seeds with a second act's crew, the careful player
wins 13, 12 and 13 of 16 on the scrapyard's three twists, 13 on each of the hold's, and 10 on each of the tanks'. Every twist sits in
definition section 6's band, and `contracts.test.ts` holds each between 8 and 14 of 16. The tanks' second twist is a second Mute, with a
rifle, walking the wet beside where you land; a knife coming in late as well took it to 5 of 16, so it doesn't come
([#434](https://github.com/luismlorenzana/uma-cyberpunk/issues/434)). The test players give no Orders, so the second one only helps.
Waiting or rushing never wins. Each is dressed as the leading Heroine's home.

## What isn't here yet

| What | Where |
|---|---|
| Every chapter on its requirements, through the four acts | [#227](https://github.com/luismlorenzana/uma-cyberpunk/issues/227) |
