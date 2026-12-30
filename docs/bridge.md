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
- **You choose the pair.** Whoever's aboard, her party goes down and its sister party flies. With more than one pair aboard,
  the bridge asks which, and two of one pair aboard is a choice of which way round. With one, there's nothing to ask. The
  save keeps who went down, from the moment they fly to the board below.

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
- **What the screen shows is the round's own number,** with whoever's at the station: a raised shield's new height, each
  shot's damage and what a reroute finds are worked out by the rules the round plays (`shotOf`, `raisedOf` and
  `reroutedOf` in `bridge.ts`), never by the screen. Tapping a part of hers a second time adds a second shot only while the
  first wouldn't break it, from where you'll be after this round's helm order; otherwise it takes the shot back, since a
  second shot at a broken part goes wide.

## Every order matters

The old game's sorties were won by giving one order over and over (definition section 1). These can't be:

| Somebody who… | |
|---|---|
| Does nothing | Never gets there |
| Only closes in | Never gets there: the helm's knocked out under her |
| Only fires | Never gets there |
| Only raises shields | Never gets there |
| Closes in and fires, every round | Never gets there |
| Gives random orders | Lands about one time in twelve, nearly always the hard way (between 4% and 14%, and nine in ten of those landings hard, over 400 flights) |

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

## Keel ships: the capitals' sorties

Each capital has a keel ship over it, and her sortie is flown before its Herald ([#305](https://github.com/luismlorenzana/uma-cyberpunk/issues/305)):
`warship-<system>`, over `capital-<system>`. The pair's sister party flies her, as the picket's does, and the five Leaders go down.

- **She stays and fights.** No running: six rounds, and her guns are heavier than a picket's. Near or alongside is only where you
  shoot from, because her decks are manned while she's whole.
- **Her keel is the target.** It's the one part that ends it: break it, and you're aboard her as she goes down. She does nothing below
  at all then, so the capital's fought without her shells, turrets or second wave. Hold out to the end without breaking it, and she's
  held you off.
- **No one order lands under her,** and the tests fly every one: doing nothing, only closing in, only firing, only raising shields,
  closing in and firing, only firing at the keel, closing in and firing at it, and closing in, raising the side she shows and firing at
  it. Random orders all but never land: under one flight in fifty, over 200 flights under each. A plan does: raise what she's about to hit, reroute, fire at the keel, and mend the guns when a shot gets
  through.
- **Each is her own,** by her keel, her guns and when her fighters come:

| Ship | Keel | Bow and stern guns | Fighters, in rounds |
|---|---|---|---|
| `warship-arclight` | 48 | 10 and 7 | 1, 3, 5 |
| `warship-nacre` | 50 | 9 and 6 | 1, 2, 4, 5 |
| `warship-cindervale` | 52 | 11 and 8 | 2, 4 |
| `warship-far-meridian` | 54 | 9 and 6 | 1, 4 |
| `warship-virelai` | 46 | 9 and 9 | 2, 3, 5 |

Cindervale's keel is the second heaviest because her guns are the heaviest: on a keel of 40, firing at it and nothing else landed under
her, so one order won. 52 keeps every order on its own short of her.

**Go down without her sunk**, and the capital's under all of it: shells on your landing in rounds one and two, two turrets on the back
ledges, the second wave, and shells on the way in near the end, with one Order and no Charge.

## Who she is, by her stats

Each Heroine's stats count at her station, beside what her job adds (definition section 9):

| Station | Her stat | What it does |
|---|---|---|
| **Guns** | Power | Every shot a point harder for each over 3, softer for each under |
| **Shields** | Stamina | A raise goes a point higher for each over 3, lower for each under, and so does the top a raise can reach, which is never lowered |
| **Engineering** | Wit | At 5, a reroute finds a Power more |
| **Helm** | Guts | At 4 or more, she stays at the helm when a shot gets through the bow |

They're on the crew's briefing, station by station, and kept with the sortie so it plays back the same.

## Her perks at her station

The canon calls Morale her spirit for the next sortie (`games/cyberpunk/power.md`), so what's lit between you and whoever's at a station
works there ([#326](https://github.com/luismlorenzana/uma-cyberpunk/issues/326)). It's read from Life when the four go up, the same
as a ground fight reads it, and kept with the sortie: a bar that moves later doesn't change one that's flying. The crew's briefing
says what's lit at each seat.

| Her perk | At her station |
|---|---|
| **Friend**, "Got you" | The blow that would have sunk you leaves the hull at 1, once a sortie, whoever's Friend and wherever she is |
| **Trusted**, "Your turn" | One more round to take back. One however many are Trusted |
| **Dating**, "In step" | What her station does is a point better: a shot 1 harder, a raise 1 higher, a reroute a Power more, and at the helm a turn for nothing |
| **True Love**, Resonance | The Captain calls her name, once a sortie: her station's orders cost nothing that round. It's 20 more of her Morale, as on the ground |

- **None of them holds a station or adds Power every round.** A helm that can't be knocked out lets "close in and fire, every round"
  land, and so does a Power more a round: both were found doing it already, with a Guts of 4 and with the Reactor, and are
  [#340](https://github.com/luismlorenzana/uma-cyberpunk/issues/340)'s to fix. So Friend saves the ship and not her station, Dating
  is a free turn at the helm and never her Guts, and True Love's free round is once.
- **No one order wins with every perk lit at every station,** with no crew or the crew each station's made for, under the picket and a
  keel ship. Random orders land the picket under a third of the time with all of them lit, and under a fifth with any one lit
  everywhere (one in ten with nothing). A bond is worth something up there, and tapping still doesn't win.

## What it takes, and what comes back

A sortie reports back as a ground fight does (`battle/done`), when the five go down after it, landed or anyway:

| | |
|---|---|
| **Morale** | A short mission's, 10, from each of the four, and 20 more from whoever's name was called. The same won or lost |
| **Moments** | `covered` for a Friend's save, `resonance` for her name called, for Life to turn into scenes |
| **Growth** | A mission together for each two of the four, so partners grow. The crew's level and her job's ranks come from the ground, so the deck's picket, flown as often as you like, doesn't raise them |

## Who says what

In the real game the crew say their own lines, from the pack: the ones each Heroine has for a fight (`heroine/<her>/battle/<name>`),
said about the ship. Landing is the helm's `win`; her name called is hers, `together`; a Friend's save is hers, `cover`; a part of theirs
broken is the guns', `break`; a station knocked out is that station's, `part-lost`. Each once a sortie, the most telling first, and
nobody says anything her pack hasn't got. Only the invented game says the lines written here.

## The repair stop

An Operation gets one repair stop (definition RG20), and this is one of its two kinds: between the bridge and the board below, on
the briefing, once the sortie's landed, wherever it was flown from. The other is the ground's, between two of the Operation's
boards (definition section 3, "What carries"); taking either takes the Operation's one. The board under the deck's picket is briefed for it as a chapter's is: the five, the ship's
state and the stop, then Go. The hull's mended, so there's no Order lost for it, but the time it took is spent, so there's nothing early about the landing
either. Going down anyway after a sortie that never got there, it's your Order back. Once taken, it's gone for the Operation.

## Its sounds

The bridge has its own four (definition section 15), the ground fight's family, bigger and further away, and never the ground's:

| Sound | When |
|---|---|
| `ship.fire` | A shot of yours goes, flak goes up, or a shot of theirs gets through a shield or comes in past them |
| `ship.shield` | A side's raised, or a shield stops a shot whole |
| `ship.break` | A part of hers breaks, or one of your stations is knocked out |
| `ship.alongside` | You've landed: alongside, jumped, or aboard her as she goes down |

The rest are the shared ones every screen uses: a tap, a confirm, a round taken back, a channel opening before a line. Sound
stays off until the owner turns it on, and everything a sound says is on the screen as well.

## Six cues

The canon gives sorties six cues (`games/cyberpunk/battle.md`, "Ship combat"), and the book's bridge register places them
([#306](https://github.com/luismlorenzana/uma-cyberpunk/issues/306)). Each is a sortie with **something of yours out there too**,
alongside your starboard side: whatever gets through that shield, and every fighter's strafe, goes for it and not your hull. Lose it,
and the sortie's lost. Each is won its own way: by **holding** it through to the last round, or by **breaking her bow and stern guns**
before she gets it (or, over a capital, by breaking her keel).

| Cue | The sortie | Won by | The board below |
|---|---|---|---|
| A relief convoy | `warship-arclight` | Holding the convoy through | `capital-arclight` |
| A lane held | `warship-nacre` | Breaking her guns before she shuts it | `capital-nacre` |
| A shelter evacuation | `warship-cindervale` | Holding the ferry through | `capital-cindervale` |
| A survey approach | `warship-far-meridian` | Breaking her guns before she finds the shuttle | `capital-far-meridian` |
| An escort | `warship-virelai` | Holding the cutter through | `capital-virelai` |
| The first crossing covered | `crossing`, a picket | Breaking her guns before she finds the crossing | `the-gate`, the crossing's first board |

- **Flown first.** A chapter whose board has one of these over it flies it before the briefing: each capital's, and each pair's crossing
  before the gate. The sister party flies; the five go down after. The picket over the dry lock stays the deck's own.
- **What it changes below** is what you broke, as the picket's does: shells on your landing, two turrets, the second wave, and shells on
  the way in (on the lock, at the gate). Won by holding, she's still up there with whatever you didn't break.
- **No one order wins any of them:** the tests fly every order on its own, the keel's too, and random orders don't land. A way under
  each is in `warships.test.ts`.
- **Who's protecting what** is the board's own words: the convoy, the ferry, the shuttle, the lane's tenders, the cutter, the crossing.
  What's said about them aloud is the story's ([#297](https://github.com/luismlorenzana/uma-cyberpunk/issues/297)).

## What isn't here yet

| What | Where |
|---|---|
| A Heroine's habit counting at her station | Not yet given to anybody |
| The book's other sorties: each Reach's arrival, the Palinode's, the Concord's and the Hush's | The book's bridge register has them; they're flown on these six's rules when their chapters are written |
