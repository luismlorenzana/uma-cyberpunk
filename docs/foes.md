# Who you fight

> **Status: 30 December 2026.** Built from the canon's `games/cyberpunk/foes.md` and `pages/antagonists.md`, which win where this
> differs. The rules are `foes.ts` in [`packages/rules/battle`](../packages/rules/battle/README.md), tested in CI. Names, lines and
> pictures come from the pack, by slot, and aren't here.

## The short answer

- **Ninety foes have a name.** Each is one of ten peoples, two to a system, and one of three ranks: Lieutenant, Herald, Queen.
  A slot such as `arclight.outer.herald-1` says all of it.
- **Each people fights one way.** Every one of them does it, whatever her rank, so you learn it from a Lieutenant and know it when
  a Herald does it. You can see it coming, and there's something to do about it.
- **Behind them are two kinds nobody names:** soldiers who fight together, and machines that each do one thing.
- **Beaten, a woman goes home free.** Only the enemy itself ends: its machines and its ten Queens. Nobody beaten joins your crew.

## The ranks

| Rank | How she fights | What to do | Built |
|---|---|---|---|
| **Machines** | One order each, which you can read off it: keep by something, walk a beat, or shoot whoever's nearest. No Charge, no answers | Walk it into something, or take it over | Yes |
| **Soldiers** | Near each other, they earn a Charge more a turn while their lead voice stands | Break any part of the lead voice, and they all lose what they're holding | Yes |
| **Lieutenant** | One big attack on a countdown, held in one arm. At half her Core she leaves | Break the arm in time, or drive her off | Yes |
| **A Lieutenant, back again** | The part you broke first is half as strong again. What's across from it paid: it's down to 70%. She stays to the end, and her big attack never comes down on the Herald she's back beside | Go for the part that paid | Yes |
| **Herald** | Every other turn, one of her soldiers within four tiles of her (a Deck's reach) goes again. At half her Core she drops her shield, moves a tile further, and her turns come in 60% of the time | Cut her off from her soldiers: with none of them within four tiles, nobody goes again. Then change your plan | Yes |
| **Queen** | Her rig is part of the board: her Core on a summit, her arms and Legs round it, each a piece of her that fights | Break a piece, climb onto it, and strike her Core from beside it ([the ten Queens](#the-ten-queens)) | Yes |

**The Collared** are people made to fight, and never foes. The Collar is what's opened. That's the definition's
[section 7](rpg/definition.md#7-who-you-fight).

## Ten peoples, one way each

The highest of them still standing does whatever's done once: she challenges, shuts and floods.

| Slots | Her way | Exactly | What answers it |
|---|---|---|---|
| `arclight.outer` | **Picks one of you to duel** | The nearest of yours when she starts. She goes for nobody else, and the rest leave that one to her: they never strike her, even with nobody else in reach, but hold or move on one of the others (joining her own strike is hers). Anybody else's blow at her does half, whatever it is: a weapon, a signature, a shell or a push. When that one kneels, she picks again | Decide who's nearest. Send somebody who can take it, or keep her busy and break the others |
| `arclight.inner` | **Shuts every way out but one** | One a turn, the one you're nearest to first. A way somebody's standing in can't shut: it waits, still open, and shuts the moment its tile's clear. Then, once it's the last, they crowd the last | Break one open: a shut way takes 14. Or be at the far one before it's the last |
| `nacre.outer` | **Floods the floor** | From her own feet, and a tile further each of her turns, on her feet's level and below, never up | Get above it, or let it rise and drop a live cable in |
| `nacre.inner` | **Leaves a decoy** | The first blow at each of them lands on nothing, and she's up to two tiles away. The forecast says so, and where | Spend something small on it first |
| `cindervale.outer` | **Sets the floor alight** | Under whoever she strikes. It doesn't touch her | Keep moving, or fight in the wet |
| `cindervale.inner` | **Shrugs off the first break** | Whatever would have broken first stays at 1 | Break something you don't need with something light |
| `far-meridian.outer` | **Can't be seen until she strikes** | Nobody can reach her from further than the next tile by any blow there is: a weapon, a join, a hack, a drop-in, a signature of any shape, a shell or a watch. A hit from somebody else doesn't give her away; only her own strike does, or her answer to one. A turn without a strike, and she's hidden again | Stand beside her, or make her come to you |
| `far-meridian.inner` | **Charges in a line, and freezes it** | A straight run of two tiles or more leaves ice for two rounds. Anybody else who steps on it stops there | Don't stand in her lanes. Fire melts it |
| `virelai.outer` | **Comes in threes** | Three of them within two tiles of the same one of yours strike as one, for no Charge: those three, and none of hers from further off | Break up any two of them |
| `virelai.inner` | **Comes in on the flank you aren't watching** | The canon left it to the book, which set it ([#249](https://github.com/luismlorenzana/uma-cyberpunk/issues/249)). Each turn one of your flanks is lit, and her blow from the front lands on the other one, as a blow from that side does: harder, and past a shield on the lit side, and no more or less for her Guts than any blow from the side. It turns over with every turn taken, so the forecast shows it | Keep your shield on the side that isn't lit, or get round her first |

**None of it is a surprise.** The forecast plays the turn, so a decoy, a shrug and a halved blow all show before you commit: a decoy's
real tile is marked on the board, and the fight screen says which of your flanks is lit while one of the unlit way is standing. No foe
knows anything you can't see: a foe weighs her turns by playing them on a copy of what's on the board, with the same seeded luck the
forecast uses ([#390](https://github.com/luismlorenzana/uma-cyberpunk/issues/390), `ways.test.ts`).

## What becomes of them

| Who | Beaten |
|---|---|
| **Anybody of the ten peoples** | Freed. She goes home, and `BattleReport.freed` names her slot, as it does whoever's Collar came open (by her slot, or her place on the board when she has none). A won fight hands it back ([#406](https://github.com/luismlorenzana/uma-cyberpunk/issues/406), `report.test.ts`) |
| **The Collared** | Freed when the Collar opens |
| **Machines, and the ten Queens** | They end, and come apart into light |

A few women have a fate of their own after that, which is the story's to tell. None of them comes aboard.

## The three lead fights of the first release

Parties 1 and 2 face three foes with names. Each fight is her people's way made into a whole board, and it's won by bringing her
down or driving her off before the count runs out.

| Fight | Who | The board | Her big attack | What it asks |
|---|---|---|---|---|
| **The challenge** | `arclight.outer.lieutenant-1`, in the first act | An open yard, 10 × 8, with ledges behind her and a rise in the middle | Late in round three, on whoever she's duelling and the four tiles beside that one | Who fights her, and that everybody else keeps off while the cannon counts |
| **The last way** | `arclight.inner.lieutenant-1`, in the first act | A wall right across, 10 × 8, with three ways through. She shuts the first before you've moved | Late in round three, on the last way she's left open | Go now, or break a way of your own |
| **The conductor** | `arclight.outer.herald-1`, in the third act | A wide stage, 11 × 8, everybody at the third Mark | None of her own. Both of the pair's Lieutenants are back beside her, each with hers | The Herald, or the soldiers she keeps sending? And you know where each Lieutenant's thin |

**How often a careful player wins, first try.** Somebody who waits, or runs straight at her, never does, and random taps win
at most five in a hundred.

| | Story | Standard | Hard |
|---|---|---|---|
| **The challenge** | 78% | 59% | 7% |
| **The last way** | 73% | 71% | 12% |

That's the game's own player, right 17 turns in 20, over 100 fights each, measured again on 31 December once every way held exactly ([#390](https://github.com/luismlorenzana/uma-cyberpunk/issues/390)). The challenge's Lieutenant has a Core of 62 now, from 50: with her people leaving the one she's picked to her, somebody who only ran at her won it. Both play in [the app](../apps/web/src/battle/README.md), and no person has
timed one yet. The conductor has both of the pair's Lieutenants back now, and is measured with the other nineteen pairs' Heralds
([below](#a-herald-for-every-pair)).

The third act's fights are for ten, on two linked boards. The conductor is the expedition's second board, after the approach
([Operations](operations.md#two-linked-boards)).

## Who's on the board

A board is built for one of a people's Lieutenants, or one of their Heralds, but forty parties meet forty Lieutenants. So the story
says who she is: a chapter's fight carries the slots its chapter sends (`Terms.cast`), and each takes the place of the board's own
named foe of the same people and rank (`castOn`). Her name and picture come from the pack by that slot, and so does what she remembers
of you: a Lieutenant back in the third act is heavier where the five broke her, by her own slot. Whoever the story sends that the
board has no room for stays home. A fight outside a chapter keeps the board's own.

**As herself** ([#392](https://github.com/luismlorenzana/uma-cyberpunk/issues/392), `apps/web/src/battle/radio.ts` and `going.ts`):

| | By her slot | Else | Else |
|---|---|---|---|
| **Her name** | `foe/<slot>` | | Her rank, as the board says it |
| **Her line as the fight opens** | `foe/<slot>/channel/<n>`, or `foe/<slot>/again/<n>` for a Lieutenant back again | Her rank's, `foe/<rank>/channel/<n>` (and `again`) | The staging's own opening line, as before |
| **Her picture** | Master data's enemy art for her slot, `foe/<slot>`, once it's published | | Her rank's drawn figure |

The fight's lead speaks first, then whoever ranks highest of the named. `{foe}` in a line is her name. Nothing she says is in the code.

## A board for every way

Every people's Lieutenant has a board of her own ([#303](https://github.com/luismlorenzana/uma-cyberpunk/issues/303)): the
challenge for the duel, the last way for the seal, and `lieutenant-<people>` for the other eight (`missions/lieutenants.ts`). Each is
10 × 8 at the first Mark, with her big attack on a countdown in her right arm and two more of hers by round three, and she leaves at
half her Core. Her people's way shapes the rest:

| Board | Her way | The board | Her big attack |
|---|---|---|---|
| `lieutenant-nacre-outer` | The water keeps rising | A sunk yard with a cut cable in it. The water spreads from her feet a tile a turn, and once it reaches the cable all of it is live. She's above it | Down the line she faces |
| `lieutenant-nacre-inner` | The first blow lands on a decoy | A gantry right across the back. She keeps to it, her own keep by her, and her arms and Legs are heavy | All round her |
| `lieutenant-cindervale-outer` | The floor's alight where they strike | Terraces down from the furnace, with oil on the floor | Down the line she faces |
| `lieutenant-cindervale-inner` | The first break doesn't take | Two raised plates either side, and her up between them | On the line you came in on |
| `lieutenant-far-meridian-outer` | Nobody aims at her from further off until she's struck | A yard of pillars | On the middle |
| `lieutenant-far-meridian-inner` | Where they charge in a line, it ices | A long hall cut into lanes | Down the lane she faces |
| `lieutenant-virelai-outer` | Three round one strike as one | Pens with low walls, four of hers from the start, and her on the gantry, a step at a time | Where you'd stand to shoot at her |
| `lieutenant-virelai-inner` | She lights one side and comes in from the other | A hall half in the dark | Down the line she faces |

**How often a careful player wins**, first try: the game's own player, right 17 turns in 20, over sixteen seeds at the first act's
ranks. Somebody who waits, or only runs at her, never does.

| Board | Wins | Board | Wins |
|---|---|---|---|
| `lieutenant-nacre-outer` | 12 of 16 | `lieutenant-far-meridian-outer` | 10 of 16 |
| `lieutenant-nacre-inner` | 14 of 16 | `lieutenant-far-meridian-inner` | 12 of 16 |
| `lieutenant-cindervale-outer` | 14 of 16 | `lieutenant-virelai-outer` | 14 of 16 |
| `lieutenant-cindervale-inner` | 11 of 16 | `lieutenant-virelai-inner` | 12 of 16 |

**Where they're fought:** a party's `lieutenant` chapter is fought on her people's board, from the first slot its chapter sends.

## A Herald for every pair

Each of the twenty pairs frees one Herald in the third act, with both of the pair's Lieutenants back beside her
([#303](https://github.com/luismlorenzana/uma-cyberpunk/issues/303)): the expedition's second board, after the approach
(`missions/heralds.ts`). A system's four pairs free three of its outer people's Heralds and one of its inner people's, so the board is
named for her slot: `herald-<system>-outer-<1 to 3>` and `herald-<system>-inner-1`, and the first release's is the conductor.

- **Four stages,** the same four in every system, so each of a system's pairs has her own: the conductor's wide stage (outer 1), two
  towers with a Lieutenant up on each (outer 2), a long ramp from one side (outer 3), and a gallery over a pit (inner 1).
- **Two ways on one board.** The Herald and her Chorus fight her people's way; the outer Lieutenant fights the outer people's, and the
  inner the inner's. Where one of them shuts ways out, there are three across the middle.
- **Both of them, as the five left them.** Each is heavier where she was broken in the first act, by her own slot, and stays to the
  end. Each has her big attack: the outer's in round four, the inner's in round five, and on Hard the outer's again. It's on whoever's
  being duelled, on the last way out, or down the line she faces, and it never comes down on the Herald.
- **Measured out,** her Core, how long you have, and how hard their big attacks land, per board (`TUNE`). Where every one of her people
  is twice as hard to put down (the decoy, and the first break that doesn't take), her people are lighter and nobody's up with a
  rifle: both boards, the shrug's as well since [#391](https://github.com/luismlorenzana/uma-cyberpunk/issues/391), with a heavier
  Core for her to make up for it.

**How often a careful player wins:** the game's own player, right 17 turns in 20, over sixteen seeds, at the third act's ranks (three
in each job). Somebody who waits, or only runs at her, never does.

| System | Outer 1 | Outer 2 | Outer 3 | Inner 1 |
|---|---|---|---|---|
| `arclight` | 13 of 16 (the conductor) | 12 of 16 | 14 of 16 | 14 of 16 |
| `nacre` | 11 of 16 | 13 of 16 | 14 of 16 | 9 of 16 |
| `cindervale` | 10 of 16 | 12 of 16 | 15 of 16 | 13 of 16 |
| `far-meridian` | 10 of 16 | 14 of 16 | 14 of 16 | 14 of 16 |
| `virelai` | 13 of 16 | 13 of 16 | 14 of 16 | 13 of 16 |

Measured again once every way held exactly ([#390](https://github.com/luismlorenzana/uma-cyberpunk/issues/390)). The duel's people
leave the one she's picked to her, so somebody who only ran at the conductor or the third duel Herald won: their Lieutenants' big
attacks land harder (38 and 30, from 22), and the conductor and the second have heavier Cores (70 and 76), measured with the five
landing on their own tiles ([#438](https://github.com/luismlorenzana/uma-cyberpunk/pull/438)). The water no longer climbs, so the
flood's three Heralds have heavier Cores.

**Where they're fought:** a pair's `expedition` objective is the approach and then her board, from the Herald's slot its chapter
sends. Until the pack sends one it's the conductor.

## The last foes

Every lead foe on the way to the end has a fight of her own ([#251](https://github.com/luismlorenzana/uma-cyberpunk/issues/251)),
from the canon's `games/cyberpunk/foes.md` ("The ranks" and "The ten Queens") and `games/cyberpunk/battle.md` ("The acts in
Operations"). The boards are `missions/last.ts`.

### The five capitals' Heralds

Act II: each system's inner people holds its capital with a Herald (whichever of their three the home's chapter sends), against the five Leaders the canon
sends. Each capital is its own board, `capital-<system>`, 11 × 8 at the second Mark: the Herald at the back with her lead voice and
her Chorus, two more of them by round three, and her big attack on the middle of the yard. The yard is the capital's own, and her
people's way shapes the rest:

| Capital | Her way | Its yard | What's different about her |
|---|---|---|---|
| `capital-arclight` | Shuts every way out but one | A plaza under the relay spire, open, with a rise in the middle | Three ways out across the middle; her big attack falls on the last one left. One more of her Chorus from the start |
| `capital-nacre` | Leaves a decoy | A deep hall: her gallery right across the back, open to the sides below | She keeps to the gallery and her Chorus keep by her, her arms and Legs are heavy, and her big attack falls round her: from the front you're wearing her down, and crowding her is what she punishes |
| `capital-cindervale` | Shrugs off the first break | The forge steps, terraces down from her side | Her Core's light (52 by `CAPITAL_TUNE`, against 64 and 66 at the flood's and the unseen's), since the first break on her doesn't take |
| `capital-far-meridian` | Charges in a line, and freezes it | Two long lanes walled in either side of the middle | Less time, and a heavier Core |
| `capital-virelai` | Comes in on the flank you aren't watching | Garden terraces, with planters standing in the yard | Less time to do it in: 900, where most have 1,000 |

### The ten Queens

Act IV: `queen-<people>`, 11 × 9 at the fourth Mark. **A Queen is part of the board.** Her rig is three tiles wide: her Core on a
summit three levels up, and round it her left arm, her right arm and her Legs, each a piece of her that fights. Nothing reaches the
summit while they stand. Break one and it comes apart into light, and its tile is ground to climb on; from there, beside her, her
Core can be struck, and only from there. Her Core can't be reached from further off by any blow there is, aimed, hacked, dropped on,
signed at or shelled (it's out of sight, as somebody unseen is), and that holds all fight: a hit never gives her away. Her right arm
sings: twice, across the two rows you have to cross (on Hard a third time, as every leader's big attack comes once more), and
breaking it stops the song. Her Chorus are on the gantry behind her, and two more come by round three.

Each is her people's way at its fullest: everybody of hers fights it, the pieces of her too. A decoy never moves a piece of her rig.
Some ways make a Queen far harder than others, so her Core and her Chorus are set per way to the same three wins in four. Once her
Core stayed out of sight all fight ([#389](https://github.com/luismlorenzana/uma-cyberpunk/issues/389)), nobody could shoot it from
below after a first blow any more, and eight were set again: the duel, the shut ways, the fire, the ice and the unlit flank lost the
second of their Chorus on the far gantry, four of them with a heavier Core for it, and the flood, the decoy and the shrug have lighter
Cores.

**Where she is.** Her rig is the same three tiles wherever she is; what's round it is the place's. An outer Queen is fought at her
system's node: the relay mast's foot (`arclight`), a sunk anchorage with quays (`nacre`), the slag terraces (`cindervale`), a ring of
berths with a pillar each side (`far-meridian`), and the root garden's raised beds (`virelai`). The five inner Queens are in the
Concord, a hall of state with its pillars.

### How often a careful player wins

The game's own player, right 17 turns in 20, over sixteen seeds for a capital and twelve for a Queen, with job ranks as the acts
have them: rank 2 for the capitals and rank 3 for the Queens. Somebody who waits, or only runs at her, never wins any of them.

| | Wins | | Wins |
|---|---|---|---|
| `capital-arclight` | 11 of 16 | `queen-arclight-outer` | 9 of 12 |
| `capital-nacre` | 11 of 16 | `queen-arclight-inner` | 10 of 12 |
| `capital-cindervale` | 12 of 16 | `queen-nacre-outer` | 7 of 12 |
| `capital-far-meridian` | 14 of 16 | `queen-nacre-inner` | 7 of 12 |
| `capital-virelai` | 12 of 16 | `queen-cindervale-outer` | 9 of 12 |
| | | `queen-cindervale-inner` | 9 of 12 |
| | | `queen-far-meridian-outer` | 10 of 12 |
| | | `queen-far-meridian-inner` | 9 of 12 |
| | | `queen-virelai-outer` | 10 of 12 |
| | | `queen-virelai-inner` | 10 of 12 |

The capitals were measured again too once every way held exactly ([#390](https://github.com/luismlorenzana/uma-cyberpunk/issues/390)):
the flood's Herald, whose water no longer climbs, has a heavier Core.

**Where they're fought:** a home's `capital` chapter is its capital's Herald, and its `node` chapter is its outer Queen. The game's
own two last chapters ([#323](https://github.com/luismlorenzana/uma-cyberpunk/issues/323)) are each a Queen's board, and nothing in
the story falls to a win nobody fought:

| Chapter | Its road | Its objective |
|---|---|---|
| `story/finale-1`: the five who rule it all | The relay at Mark 3, as a node's road is the sweep | The inner Queen the story sends, on her own board in the Concord (`queen-<system>-inner`) |
| `story/finale-2`: where the rest are sleeping | The sweep at Mark 3 | The outer Queen the story sends, in the Hush (`hush-<system>`) |

- **Which Queen:** the story sends both finales the same two Queens, by slot, and each takes the one it's about: the Concord an
  inner Queen, the Hush an outer one. With none sent, it's the first system's. Which two, and in what order, is the story's packet's
  ([#227](https://github.com/luismlorenzana/uma-cyberpunk/issues/227)).
- **The Hush is her own board, fought again where she sleeps.** An outer Queen's voice anchors her node, and her body sleeps in the
  Hush (the canon's `games/cyberpunk/foes.md`, "The ranks"), so `hush-<system>` is her node's board, rig, tuning and all, dressed as
  the Hush. Her node's three wins in four hold there, and a test says the two boards are the same but for where they are.
- **Both are Operations** (definition section 3, "What carries"): what breaks on the road carries to the Queen.

## Every place as itself

There are 65 boards on 35 maps ([#304](https://github.com/luismlorenzana/uma-cyberpunk/issues/304)): the first fights', the first
release's Operations, the contracts, a Lieutenant's for each way, four Herald stages, each capital's yard, each system's node (each outer
Queen's board twice, at her node and in the Hush), and the Concord. A
board's map is the same wherever it's fought; **what stands round it is the place's**, and every board is somewhere. There's no plain
yard left (`apps/web/src/battle/board/places.ts`). The three opening boards are the exception: the last lift, Shift change and the dry
lock build their own scenes, and aren't dressed or lit by place.

- **The count:** 65 boards on 35 maps (`boards.test.ts` holds it). 22 maps carry one board each: the last lift, the dry lock, the
  challenge, the last way, the roofs, the far side, the eight other Lieutenants' boards, the five capitals and the three contracts.
  The other 13 carry two to five: Shift change and the cage car; the sweep, the approach and the sweep at Mark 3; the relay, the gate
  and the relay at Mark 3; the four Herald stages, five each; each outer Queen's, at her node and in the Hush; and the Concord's five.

- **Twenty-two places,** by id: each system's `home`, `capital`, `reach` and `node` (`arclight/home` and the rest),
  `halcyon/concord`, and `the-hush`, still, cold and nearly dark. Their names are the pack's; the code says none.
- **Which place:** a board is fought where its act is. Act I's boards at home, Act II's at the capital, Act III's in the Reach (their
  Mark is 3), an outer Queen at her node and an inner Queen in the Concord. A capital's and a Queen's place is their own; every other
  board is in the system the story's fighting it in: a home's chapter says so, a named foe's slot does, and otherwise it's the
  Heroine's own home. Outside the story it's the first release's system.
- **How a system looks:** its court's colour in the lamps and the light, its own walls, and what its occupation takes (the canon's
  `games/cyberpunk/homes.md`) standing behind the board: a tram stopped on its rails (`arclight`), a channel with boats moored in it
  (`nacre`), furnace stacks (`cindervale`), the corridor's arches over cargo berths (`far-meridian`), and raised beds with a lift tower
  (`virelai`). The Concord has its columns and its dais.
- **How a kind of place looks:** home is night in the city, a capital is dusk with the occupation's banners, a Reach has its own sky
  and shards of the court's colour, and a node is dark round its anchor.

Every board is built as every place it can be fought in by `places.test.ts`, and a few of them are seen in Chrome by the feel check.
