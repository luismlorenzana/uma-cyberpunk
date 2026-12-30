# The bridge

> **Status: 30 December 2026.** Ship combat ([#226](https://github.com/luismlorenzana/uma-cyberpunk/issues/226)), Cyberpunk's
> bigger mode and only Cyberpunk's (the canon's `pages/combat.md`, "Keep them apart"). From the canon's
> `games/cyberpunk/battle.md` ("Ship combat"), `games/cyberpunk/hub.md` (the bridge and its four stations) and
> `games/cyberpunk/player.md` ("On the bridge"), and the battle spec's section 13 ([definition.md](rpg/definition.md#13-the-bridge)),
> which has the numbers. The rules are `bridge.ts` in [`packages/rules/battle`](../packages/rules/battle/README.md).

## The short answer

- **A sortie is one bridge fight:** their ship side on, showing what it'll do; your orders, with never enough Power; then
  the round plays out at once. Five rounds, about three minutes. No dice: what the screen shows is what happens.
- **You give the orders, and four Heroines carry them out,** one at each station: the helm, the guns, the shields and
  engineering. Who's at a station shapes what it can do.
- **No order wins by being given over and over.** Closing in, firing, raising shields or doing nothing, round after round,
  never gets you there. Tests say so for every crew.
- **What you break up there isn't there when the five go down.** The sortie's outcome is kept, and the next mission fought
  under that ship is fought without the parts you broke.
- **It's on the ship.** Once a pair's aboard, the bridge has a sortie to fly: four of one party at the stations, and the
  other party's five go down. The calendar doesn't move for it.

## The ship is a rig you stand inside

The same parts and the same breaks as a rig on the ground (definition section 4, "What a break does"):

| A rig | Your ship | Theirs |
|---|---|---|
| **Core**: when it's gone, it's over | The hull, 36 | Not a target on a picket: she runs before it matters |
| **An arm**: its weapon goes with it | A side, port or starboard, with its own shield and a station behind it. A shot through the shield knocks that station out until it's mended | The bow guns and the stern guns: break one, and it doesn't fire this round or any other |
| **Legs**: how she moves | The bow, with the helm behind it | The engines: break them and she can't run |
| **Where you stand is what you hit** | They hit the side you show, and the next side round with the stern guns. Turning shows them another | You touch the part you fire at |

A station knocked out is a broken part: nothing at it works until engineering mends it, as a Med mends an arm.

## Four stations, each held by a Heroine

| Station | Its orders | Made for | What she adds there |
|---|---|---|---|
| **Helm** | Turn another side to them (1). Close in a step (2) | A Thruster | Turning costs nothing |
| **Guns** | Fire at a part of hers, twice a round at most (2 a shot). Flak the fighters (1) | A Launcher | Every shot does 3 more |
| **Shields** | Raise a side by 8, to 16 at most (1) | A Bulwark | A raise adds 12, to 20 at most |
| **Engineering** | Mend a station that's out (1). Reroute: two more Power next round (2) | A Med, or a Deck | A Med mends for nothing. A Deck's reroute finds three |

- **Who she is, by her job:** the unit on her back is her job, and it's her own role until she's learned another
  (definition sections 8 and 10). Anybody can hold any station; only the one it's made for adds something.
- **Nobody at a station** and it's out from the start, until it's mended.
- **Why the helm turns and doesn't close:** a Thruster who closed in for a Power less made "close in and fire, every round" a
  way to win, and no one plan may be (definition section 1). Turning for nothing makes the side you show the Thruster's choice.
- **The crew are chosen before a sortie:** four of the pair's second party, one a station, and two can swap. A station's
  knack is on the briefing before it's flown.

## Every order matters

The old game's sorties were won by giving one order over and over (definition section 1). These can't be:

| Somebody who… | |
|---|---|
| Does nothing | Never gets there |
| Only closes in | Never gets there: the helm's knocked out under her |
| Only fires | Never gets there |
| Only raises shields | Never gets there |
| Closes in and fires, every round | Never gets there |
| Gives random orders | Lands about one time in ten, nearly always the hard way |

The tests fly every one of these with no crew at all, with the crew each station's made for, and with a crew at the wrong
stations. Any three of her five parts can still be broken on the way to a clean landing, with no crew (definition section 13).

## What it changes below

The picket flies over the dry lock (definition section 13): her bow guns shell your landing, her relay wakes two turrets,
her hangar sends a second wave, her stern guns shell the gate, and her engines let the Lieutenant leave. Whatever you broke
isn't there.

| How the sortie ended | What the next mission under her is |
|---|---|
| **Alongside, landed** | Without what you broke. By round three, there's less of it to hold, and you choose where to land |
| **Near at the end: you jumped** | Without what you broke, and nobody has any Charge |
| **Your hull under half** | One Order fewer |
| **Never got there** | Go back to any round, start again, or go down anyway: everything's mended, one Order, no Charge |

- **The five go down straight after,** as the definition's loop has it (section 3: the bridge approach, then the landing,
  then the mission). It's one Operation, flown and fought from the ship, and it never costs a day.
- **It's kept in the save** from the moment the sortie ends until the mission under it begins, so closing the game between the
  two loses nothing. The landing screen says what's waiting below and what isn't.
- **Only a board a ship flies over** carries it. The dry lock is the picket's.

## What isn't here yet

| What | Where |
|---|---|
| The capitals' sorties, before their Heralds | [#251](https://github.com/luismlorenzana/uma-cyberpunk/issues/251) |
| Bigger ships, with a keel to aim at | With the capitals, [#251](https://github.com/luismlorenzana/uma-cyberpunk/issues/251) |
| The canon's other sortie cues: a relief convoy, a shelter evacuation, an escort, a lane held, the first crossing covered | Each with its chapter, [#227](https://github.com/luismlorenzana/uma-cyberpunk/issues/227) |
