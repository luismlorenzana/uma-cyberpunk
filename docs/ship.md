# Walking the ship

From `pages/index.md`, `games/cyberpunk/hub.md`, `games/cyberpunk/player.md` and
`games/cyberpunk/homes.md`. The pack supplies the cast and system labels.

| From | Visit | Action |
| --- | --- | --- |
| Bridge | Chart | Inspect each of five systems and its access |
| Passage | Cabins | Visit off-watch crew or open a page from the register |
| Passage | Mess | Meet residents and fit out rooms |
| Passage | Recreation rooms | Open another room, then visit it through its door |
| Passage | Launch bay | Ready a boat and take shore leave |

The ship starts on low power: the four rooms it has from the start (the bridge, the cabins and your cabin, the mess, the launch bay)
and no Reactor, so a sortie has the bridge's own Power and nothing more until the fifth capital sends one. A completed boarding chapter
admits both parties together,
once, in any order. Read membership from the campaign and completion from the save so a
reload or replay cannot duplicate passengers. Each arrival opens another fitting slot.
Fitting a room makes it a destination for crew on break. Ship work spends no time.
The duty roster controls visits. A page stays accessible during duty. Private rooms
have no command actions.

The boat stands down at each day's end: it's readied for a landing, and readied again for the next
([#330](https://github.com/luismlorenzana/uma-cyberpunk/issues/330)). On Wednesday and Saturday during free watch, a ready boat can reach a liberated
capital. The return door always works. Travel spends no watch. The calendar and
campaign own time and liberation respectively. When a calendar lists specific ports,
only that day's destination qualifies. With dates alone, calls rotate through the
free systems in roster order, two per week.

The deck plan lists every exit, including doors beyond the camera. The same rooms
work by touch when the device falls back to a list. The register shows everyone
aboard, including crew on duty. A resident's work assignment stays on the roster.
Off watch, a visit follows her current spot, with cabins as the fallback until
her room opens. Calls to people still away use the day's channel.

## The rooms

**One model of every room aboard** ([#328](https://github.com/luismlorenzana/uma-cyberpunk/issues/328), `apps/web/src/ship/rooms.ts`).
Three room systems used not to touch: the deck's fittings, the rooms freed capitals give (a line of text on the bridge), and Life's ship
spots. Now each room is one entry: where it comes from, the Life spots whose people are in it, and what it does in a fight or on the
bridge. The deck draws and walks it, the battle reads its rooms from it (`roomsFor`), and every Life ship spot is placed in it.

| Room | Comes | Who's in it | What it does |
|---|---|---|---|
| **Bridge** | From the start | Life's `bridge` | Where sorties are flown from |
| **Cabins**, **your cabin** | From the start | Anybody off watch with nowhere else to be | |
| **Mess** | From the start | `mess` | A meal together |
| **Launch bay** | From the start | `workshop`, `engine-room`, `battery` and `flight-deck`, until those rooms come | The boat ashore, and the cutters |
| **Garden**, **gym**, **lookout** | Fitted, one as each pair arrives | `garden`, `gym`, `observation` | |
| **Battery** | The first capital freed | `battery` | Strike from orbit: one of your Orders on the ground |
| **Med bay** | The second | `medbay` | Pull her out: one of your Orders |
| **Flight deck** | The third | `flight-deck` | Drop a wall: one of your Orders, and two more marked tiles on every landing |
| **Workshop** | The fourth | `workshop`, from the launch bay | Every part of every rig a Mark better |
| **Reactor** | The fifth | `engine-room`, from the launch bay | A Power more every round on the bridge |

- **The freed rooms are walkable,** off a lower deck the passage opens onto once the first capital's freed. Each says what it does
  when you're in it, and whoever works there is there: a freed Workshop takes the workshop's people from the launch bay, and the Reactor
  the engine room's.
- **Life's battery and flight deck spots** (uma-life 5.8.0, [uma-platform #479](https://github.com/luismlorenzana/uma-platform/issues/479),
  [#366](https://github.com/luismlorenzana/uma-cyberpunk/issues/366)) fill those two rooms with whoever works there once a capital sends
  them; until then, the launch bay holds them. Every room is on one of Life's ship spots, so the game has no room of its own to pass
  Life through `placeLife` (`ship-rules.test.ts`).
- **The order they come in** is the battle rules' (`ROOMS_FREED`, definition section 3), and the model checks it.
- **What a room costs** is the ship's stores' (below); **who's posted to it, and what she does there,** is "Posting the crew"
  ([#353](https://github.com/luismlorenzana/uma-cyberpunk/issues/353)).

## Posting the crew

**The Captain posts the crew** ([#353](https://github.com/luismlorenzana/uma-cyberpunk/issues/353)). The canon has the Captain run the
ship's watch bill, its rooms and its residents (`games/cyberpunk/player.md`, "What you do"), and the upkeep research has the women run the place
(uma-platform's `docs/ecosystem/place.md`, rule 8). The watch bill was a seeded rotation with one swap a day, and nobody was posted
anywhere. Now, from the watch bill's Posts, the Captain posts one of the crew to each working room, for its Duty watch
(`apps/web/src/ship/watch.ts`, `ship.ts` and `economy.ts`):

| Room | Posted there, she | A day, at the day's end |
|---|---|---|
| **Garden** | Tends the racks | 1 of the galley's stores |
| **Workshop** (the launch bay's bench until it comes) | Strips what the fights left | 1 part |
| **Med bay** | Patches up what the sorties did | A point of wear mended, if there's one |
| **Lookout** | Watches the lanes for the cutters | A cutter out comes back a day sooner |

- **One a room, posted for as long as you like,** and changed from the watch bill for nothing: posting costs no time. The rooms that do
  their work by being there (the battery, the flight deck, the reactor) need nobody.
- **She's there on Duty watch,** so that's where you find her: the one visit there is a hand, +15, as on any watch ("Watches and ports",
  [life.md](life.md#watches-and-ports)).
- **Three days at her post, then a day's rest, then back:** the fourth day she rests, off the bill and free in the mess all day, and the
  room gives nothing that day; the fifth she's back at it. It's counted from the day she was posted, so a post stands as long as you
  like. Rotation, never punishment: nothing else happens. She can't be moved to another post on her day off.
- **Who can be posted:** one of the crew aboard, and not while she's out on a cutter. Posting her to another room moves her, and starts
  her count again.
- **The pace still holds** with the garden and the workshop posted from the first day ("The pace", below).
- **The residents** are posted the same way, once the pack has them ([#347](https://github.com/luismlorenzana/uma-cyberpunk/issues/347)).

## The ship's stores

**The ship has something to spend now** ([#329](https://github.com/luismlorenzana/uma-cyberpunk/issues/329)), on uma-life's shared stores
engine ([uma-platform #463](https://github.com/luismlorenzana/uma-platform/issues/463)) and the upkeep research (uma-platform's
`docs/ecosystem/place.md`). Its two counts are the battle spec's (definition section 8: credits and parts), with the galley's stores as
the third, and each has a bond use and a fight use. They settle at the day's end, on a standing order, so a short session ends with
nothing owed, and nothing moves while the game's closed (`apps/web/src/ship/economy.ts`).

| Store | Starts | Holds | Comes from | Goes on | Its bond use and its fight use |
|---|---|---|---|---|---|
| **Credits** | 60 | 300, the strongbox | A won fight: a short one 4, a standard one 8, an Operation's 16, a sortie landed 4. A kept part sold at port, 10. A cutter's salvage, 6. A trade extractor's haul | Fitting a room, 40. The bridge's fits. At port, the galley's stores, 3 a day's half, and parts, 5 each | **Bond:** the galley's stores they buy, which set the table (below). **Fight:** the fits a sortie flies with |
| **Parts** | 8 | 40 | A won fight: 1, 2 or 3 by its size, and 1 for a sortie. A kept part broken down in the launch bay, 3. A cutter's salvage, 4. A salvage extractor's haul. Bought at port | Mending a sortie's wear, 2, and an Operation's board's, 3. The bridge's fits. An extractor, 6 | **Bond:** the Workshop's hand. On a day the day's end mends wear with parts, a hand to whoever's posted to the Workshop, at her post, plays her line about the ship. **Fight:** the ship mended; a hull that starts whole |
| **The galley's stores** | 14 | 28 | Bought at port, at the market. A crops extractor's haul | Two a day, as the crew eat aboard; one on half rations | **Bond:** the galley's table. A meal or supper aboard eats one of them, when the galley holds more than the next day's ration, and the next sortie has a Power more in its first round; what the women at the table shared goes in that sortie's report, so Life keeps it. **Fight:** a crew that starts a sortie with its full Power |

**Standing orders,** chosen at the mess: full rations, two of the galley's stores a day; or half rations, one, when every sortie's first
round has a Power less. Run out, and it's half rations until the day's end after the galley's stocked again: weaker, never anything
worse. The call ([#405](https://github.com/luismlorenzana/uma-cyberpunk/issues/405)): the stores settle at the day's end, on a standing
order, and nothing moves mid-day, so a sortie flown the day it's stocked still flies on half. **Docked** comes first
([#386](https://github.com/luismlorenzana/uma-cyberpunk/issues/386)): a new game starts on it, and it eats nothing, since nobody's aboard
to eat until the first pair boards. The first boarding puts the ship on full rations, and nobody orders it back. Whatever the ship spends,
it takes through uma-life's `stores/take` (5.12.0): what a fit costs, and the parts that mend its wear.

**What the stores are between you** ([#385](https://github.com/luismlorenzana/uma-cyberpunk/issues/385), uma-platform's
`docs/ecosystem/place.md`, rule 1: every store has a bond use as well as a fight use). Morale never depends on them: what a meal, a hand
or a visit gives her is Life's, the same with the galley full or bare.

| | When | What it gives |
|---|---|---|
| **The galley's table** | A meal or supper aboard, with more in the galley than the next day's ration | It eats 1 of the galley's stores. The next sortie has a Power more in its first round (half rations turned round, and the two cancel), and its report tells what the women at the table who flew shared, which Life keeps to talk about. With too little in the galley, the meal is Life's own: never refused, and never less Morale |
| **The Workshop's hand** | A hand to whoever's posted to the Workshop, at her post, on a day the day's end mends wear with parts | Her line about the ship |
| **The cutter's pilot** | A visit to her the day her cutter is brought home, its salvage or its haul | Her line about the run |

- **The lines are the pack's,** `heroine/<id>/ship/hand` and `heroine/<id>/ship/run` (`apps/web/src/ship/lines.ts`), once it carries
  them; until then the game says them in its own words ([#433](https://github.com/luismlorenzana/uma-cyberpunk/issues/433), the story lane).
- **What holds it:** `table.test.ts` (the table spends 1 and lifts the next sortie once, a bare galley changes nothing, Morale's the same
  either way, and the lines come on their days and not otherwise) and `sortie-bonds.test.ts` (the table's moments in the report).

**Wear.** A sortie wears the ship: 2 parts mend it, landed or not. So does an Operation's board, where the ship carries the five down
and back: 3 parts ([#332](https://github.com/luismlorenzana/uma-cyberpunk/issues/332)). What the parts can't pay is wear, and each point
takes 4 off the hull at the start of the next sortie (never below 20), until the day's end finds the parts to mend it.

**The strongbox holds 300 credits** ([#332](https://github.com/luismlorenzana/uma-cyberpunk/issues/332)): more than the dearest thing
on the list three times over, so it never stands between the ship and something to buy, and the gathering can't make a hoard of them.
Without the gathering it's never half full; with it, the refits keep it from filling (see "The pace").

**What the ship buys,** each once, and kept with the ship:

| | Costs | Does |
|---|---|---|
| **A room fitted** (garden, gym or lookout), one as each pair arrives | 40 credits | A place for the crew off watch, as before; it used to be free |
| **Plating** | 60 credits, 8 parts | A raise goes 2 further on the bridge, and its top 2 higher |
| **Armour** | 60 credits, 8 parts | The hull 6 more |
| **A condenser** | 80 credits, 10 parts | A reroute finds a Power more |
| **A refit**, a bought fit a Mark further, twice | The fit's price again and half as much more: 90 credits and 12 parts for plating or armour, 120 and 15 for the condenser | Mark 2 opens with the second capital freed, Mark 3 with the fourth. Each Mark adds: plating a raise 1 further, armour the hull 3 more, a condenser a reroute a Power more (`REFIT`). So at Mark 3, plating's raise goes 4 further, armour's hull is 12 more, and a condenser's reroute finds 3 |

- **Plating helps whoever raises, and never starts a shield higher:** a head start on every side let "close in and fire, every round"
  land the picket, which [#340](https://github.com/luismlorenzana/uma-cyberpunk/issues/340) closes. A test flies every one order with all
  three fits under the picket and every keel ship, and none of them lands; and again with all three at Mark 3 under every sortie there
  is, and none lands then either (`ship-fits.test.ts`).
- **What the fits are worth to random orders,** measured over 200 flights each: with every fit at Mark 3, random orders land under the
  picket 22 times in 100 (9 with none), and under the sorties that give most, the virelai keel ship and its Reach and Concord, 12 to 15
  (none, or 1, with none). The test holds them under a quarter. The fits are what the stores buy: the bridge gets easier with them, and
  never by one order.
- **The credits always have a use:** once the six are bought, the refits take them, a Mark at a time as the capitals open, so the
  strongbox doesn't sit full ("The pace").
- **The crew's briefing for a sortie says what the ship brings:** its fits and their Marks, its wear, half rations, and a meal at the table.
- **The launch bay keeps the parts kept from fights,** the Hangar's shelves, where each can be broken down; the market ashore buys them.
  Rigs are still built at a fight's briefing.

## The ledger

**The ledger before a big fight** ([#357](https://github.com/luismlorenzana/uma-cyberpunk/issues/357)). The upkeep research aims the
upkeep at the big fights (uma-platform's `docs/ecosystem/place.md`, rule 9): before every sortie that reads the stores, which is every one
but a patrol (the deck's daily flight, flown with what's aboard), the briefing shows the stores' ledger ([#386](https://github.com/luismlorenzana/uma-cyberpunk/issues/386): it was only a
capital's sortie and the crossing) (uma-life's `ledger`, through `ledgerOf` in `apps/web/src/ship/economy.ts`), what's kept up and what's missing,
so a shortfall is never silent:

| Row | Kept up | Missing, it means |
|---|---|---|
| **Parts** | 5 or more: the sortie's mending (2) and the board's (3) | Wear: the hull starts 4 lower for each point not mended |
| **The galley** | 4 or more: two days on full rations | Half rations: a Power less in the first round |
| **Wear** | None | The hull starts lower, 4 a point |

Each row says how much there is against what's needed, kept up or missing, and when it's missing, what that means and the way to keep
it up (the market, the cutters, the extractors, the posted crew). The sortie can be flown either way.

## The cutters

**The ship has two cutters** ([#331](https://github.com/luismlorenzana/uma-cyberpunk/issues/331)), the small craft the canon has take a
party down (`games/cyberpunk/hub.md`, "The ship"), and now ship assets you send out, on the stores engine's runs:

| | |
|---|---|
| **A run** | One of the crew takes a cutter out to salvage what the fights left: back after three days or the next fight, whichever comes first, and it never fails |
| **What it brings** | 4 parts and 6 credits, gathered with one tap in the launch bay ("Bring them home") |
| **How many** | Two out at once, one of the crew in each |
| **While she's out** | She isn't aboard: no visit, and the Crew Book says she's on a cutter |

Where a cutter's sent is the choice: to salvage, or, once an extractor's set, for the haul (see "Gathering").

## Gathering

**What keeps the ship running comes from the freed worlds** ([#332](https://github.com/luismlorenzana/uma-cyberpunk/issues/332)), on
the stores engine's sources and runs and the gathering research (uma-platform's `docs/ecosystem/place.md`): survey a freed world for its
hotspots, choose where to set its extractor, and send a cutter with one of the crew to bring the haul home. It's all on the star map and
in the launch bay, outside the calendar's time, and nothing moves while the game's closed (`apps/web/src/ship/economy.ts`).

| | |
|---|---|
| **Survey** | Any freed world, free, from the star map: it shows its three hotspots, the one it's rich in first. The rules refuse a world whose capital's chapter isn't played |
| **The hotspots** | Salvage, 1 part a day; crops, 1 of the galley's stores a day; trade, 1 credit a day (goods sold as they come in). Each builds up to five days' worth, and stops there |
| **Rich** | Each world is rich in one of them, which gives twice as much and holds twice as much: two worlds in salvage, two in crops, one in trade |
| **An extractor** | One a world, on the hotspot you choose: 6 parts, once, and it stays |
| **The haul** | A cutter sent with one of the crew, back after two days or the next Operation's board, whichever comes first, and it never fails. "Bring them home" takes everything every extractor has built up, as well as any salvage that's back. Only a haul brings an extractor's build-up home |

- **The choice is where and whom:** which hotspot on which world, and which of the crew is away on the cutter (she isn't aboard while
  she's out). One tap gathers it all; there's no tapping game.
- **A crops extractor on a world rich in crops feeds the crew on full rations,** and once its first haul's home the galley isn't bought
  at port again (the pace's last buy is day 31, the day before that haul); one elsewhere feeds them half. That's what the gathering's for: the ship stops paying for its upkeep and puts the credits into the list.
- **Parts and the galley's stores stop at their holds,** and the credits at the strongbox, so an extractor left alone never makes a
  hoard.

## The people aboard

The canon's ship has residents as well as crew, and a **Steward** who keeps it running; the Captain runs the residents
(`games/cyberpunk/hub.md`, "The ship"; `player.md`, "What you do"). They're aboard now ([#371](https://github.com/luismlorenzana/uma-cyberpunk/issues/371),
`apps/web/src/ship/people.ts`), in the game's own words until the pack names them: the pack's format has them
([uma-platform #497](https://github.com/luismlorenzana/uma-platform/pull/497)): `person/steward`, `person/resident-<n>` with her `work`
(a Life ship spot), and `ship/welcome/<n>`; the words are the story lane's ([#373](https://github.com/luismlorenzana/uma-cyberpunk/issues/373),
and [#347](https://github.com/luismlorenzana/uma-cyberpunk/issues/347) for the book). The game reads each the moment the pack has it.

| | |
|---|---|
| **The residents** | The pack's, in order, each where her `work` says; until it has any, one by each of the game's posts: the garden, the workshop and the med bay, each called "the resident at" her room. On the deck she's in her room at work, or at her post |
| **Posted like the crew** | To any working room from the watch bill's Posts, on the same three days and a rest. She never goes out on a cutter (the rules refuse it), so a room she holds keeps working while the crew are away, where a post held by someone on a cutter gives nothing that day |
| **In the Crew Book** | Aboard besides the parties: the Steward, at the mess, and each resident, by name or by her post |
| **The Steward's welcome** | On a pair's first day aboard, once: one of the three `ship/welcome/<n>` in turn, or the game's own line until the pack has them. A save from before she was aboard has welcomed everyone already, and hears no welcome late |

- **Residents aren't Life's cast:** Life's people are the pack's Heroines, so a resident isn't visited or courted; she's shown where she
  works, and posted. Whether a book's own people join Life's cast once the pack carries them is Life's to say.
- **The Steward's name** is the pack's; until then, "the Steward". The game names her, never her line.

## The pace

**The steady player** (`apps/web/src/ship/pace.ts`, re-measured for [#386](https://github.com/luismlorenzana/uma-cyberpunk/issues/386)):
the first pair boards on day 1, and the first capital is freed with the first Operation, on day 6, so the ship puts in at a port only from
then, on the calendar's port days, twice a week. A chapter every other day with its road and its objective won, one in three an Operation
with a sortie over it, and each Operation a capital freed; the galley stocked and the parts topped up at every port; half the kept parts
sold; and everything bought as soon as the stores allow it, then each refit as soon as its Mark opens (Mark 2 from day 12, the second
capital, and Mark 3 from day 24, the fourth). Each line below is pinned by its test to the exact day or number.

**Without the gathering,** held by `economy.test.ts`:

| | Day |
|---|---|
| The three rooms | 1, 4, 22 |
| Plating, armour | 36, 48 |
| The condenser | 68, past the two months (the test holds the first five by day 60): there's always something to work towards |
| The first refit | 86 |

The galley's never short, the credits never go below nothing and the strongbox is never half full on any day of the first sixty, with 60
credits at day 60 and 14 at day 90. The parts hold is full on 8 of the first sixty days, and at day 60 there are 37 of 40.

**With the gathering,** ninety days, held by `gathering.test.ts`: the same, and from day 30 two freed worlds surveyed, crops on the one
rich in crops and trade on the one rich in trade, a haul sent whenever a cutter's free (two can be out), and the galley bought at port
only when it's low.

| | Day |
|---|---|
| The three rooms | 1, 4, 14 |
| Plating, armour, the condenser | 26, 36, 42 |
| The refits | 49, 56, 68, 80, 88: all but the condenser's Mark 3 in the ninety days |

The galley's never short, and it's bought at port on days 6, 10, 17, 20 and 31, never after. At day 60 there are 34 credits, and the
strongbox is never full: the refits take what the gathering brings in.

**With the crew posted,** the garden and the workshop from the first day, held by `posts.test.ts`: without the gathering, the six by
day 44 (days 1, 4, 16, 24, 36, 44) and refits on days 58, 72 and 90, with 5 credits at day 90; with the gathering as well, the six by day
37 (1, 4, 12, 16, 26, 37) and every refit by day 85 (44, 52, 61, 68, 76, 85). The strongbox is never full on any day, either way.

Neither starves, and neither floods: the fights pay less than they did ([#329](https://github.com/luismlorenzana/uma-cyberpunk/issues/329)
had 6, 12, 24 and 6), so the worlds matter, the refits give the credits somewhere to go, and the strongbox stops what's left.

## Walking figures

Life selects the seasonal walking sprite even during a date. Use the exact sheet and
layout from the shared reader. Signed sheets
open through the game file cache. A missing sheet or a failed load leaves the neutral card
in place. The player has no crew slot.
