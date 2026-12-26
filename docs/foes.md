# Who you fight

> **Status: 26 December 2026.** Built from the canon's `games/cyberpunk/foes.md` and `pages/antagonists.md`, which win where this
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
| **A Lieutenant, back again** | The part you broke first is half as strong again. What's across from it paid: it's down to 70%. She stays to the end | Go for the part that paid | Yes |
| **Herald** | Every other turn, one of her soldiers goes again. At half her Core she drops her shield, moves a tile further, and her turns come in 60% of the time | Cut her off from her soldiers. Then change your plan | Yes |
| **Queen** | Her rig is part of the board, and you climb it | – | Not yet: the fourth act |

**The Collared** are people made to fight, and never foes. The Collar is what's opened. That's the definition's
[section 7](rpg/definition.md#7-who-you-fight).

## Ten peoples, one way each

The highest of them still standing does whatever's done once: she challenges, shuts and floods.

| Slots | Her way | Exactly | What answers it |
|---|---|---|---|
| `arclight.outer` | **Picks one of you to duel** | The nearest of yours when she starts. She goes for nobody else, the rest leave that one to her, and anybody else's blow at her does half. When that one kneels, she picks again | Decide who's nearest. Send somebody who can take it, or keep her busy and break the others |
| `arclight.inner` | **Shuts every way out but one** | One a turn, the one you're nearest to first. Then they crowd the last | Break one open: a shut way takes 14. Or be at the far one before it's the last |
| `nacre.outer` | **Floods the floor** | From her own feet, and a tile further each of her turns | Get above it, or let it rise and drop a live cable in |
| `nacre.inner` | **Leaves a decoy** | The first blow at each of them lands on nothing, and she's up to two tiles away. The forecast says so, and where | Spend something small on it first |
| `cindervale.outer` | **Sets the floor alight** | Under whoever she strikes. It doesn't touch her | Keep moving, or fight in the wet |
| `cindervale.inner` | **Shrugs off the first break** | Whatever would have broken first stays at 1 | Break something you don't need with something light |
| `far-meridian.outer` | **Can't be seen until she strikes** | Nobody can aim at her, hack her or join in on her from further than the next tile. A turn without a strike, and she's hidden again | Stand beside her, or make her come to you |
| `far-meridian.inner` | **Charges in a line, and freezes it** | A straight run of two tiles or more leaves ice for two rounds. Anybody else who steps on it stops there | Don't stand in her lanes. Fire melts it |
| `virelai.outer` | **Comes in threes** | Three of them within two tiles of the same one of yours strike as one, for no Charge | Break up any two of them |
| `virelai.inner` | – | The canon leaves it to the book ([#249](https://github.com/luismlorenzana/uma-cyberpunk/issues/249)). Until then they fight with no way of their own | – |

**None of it is a surprise.** The forecast plays the turn, so a decoy, a shrug and a halved blow all show before you commit. No foe
knows anything you can't see.

## What becomes of them

| Who | Beaten |
|---|---|
| **Anybody of the ten peoples** | Freed. She goes home, and `BattleReport.freed` names her slot |
| **The Collared** | Freed when the Collar opens |
| **Machines, and the ten Queens** | They end, and come apart into light |

A few women have a fate of their own after that, which is the story's to tell. None of them comes aboard.

## The three lead fights of the first release

Still to come, in [#224](https://github.com/luismlorenzana/uma-cyberpunk/issues/224): `arclight.outer.lieutenant-1`,
`arclight.inner.lieutenant-1` and `arclight.outer.herald-1`.
