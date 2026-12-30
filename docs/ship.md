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

The ship starts on low power. A completed boarding chapter admits both parties together,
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
| **Launch bay** | From the start | `workshop` and `engine-room`, until those rooms come | The boat ashore, and the cutters |
| **Garden**, **gym**, **lookout** | Fitted, one as each pair arrives | `garden`, `gym`, `observation` | |
| **Battery** | The first capital freed | `battery`, once Life has it | Strike from orbit: one of your Orders on the ground |
| **Med bay** | The second | `medbay` | Pull her out: one of your Orders |
| **Flight deck** | The third | `flight-deck`, once Life has it | Drop a wall: one of your Orders, and more landing tiles |
| **Workshop** | The fourth | `workshop`, from the launch bay | Every part of every rig a Mark better |
| **Reactor** | The fifth | `engine-room`, from the launch bay | A Power more every round on the bridge |

- **The freed rooms are walkable,** off a lower deck the passage opens onto once the first capital's freed. Each says what it does
  when you're in it, and whoever works there is there: a freed Workshop takes the workshop's people from the launch bay, and the Reactor
  the engine room's.
- **Life has no battery or flight deck spot yet,** so those two open empty, with what they do. The model already places both;
  [uma-platform #479](https://github.com/luismlorenzana/uma-platform/issues/479) asks Life for them, or better, for a game's own spots.
- **The order they come in** is the battle rules' (`ROOMS_FREED`, definition section 3), and the model checks it.
- **What a room costs to keep, who's posted to it, and what she does there** come next: the ship's upkeep
  ([#329](https://github.com/luismlorenzana/uma-cyberpunk/issues/329)) and the people aboard
  ([#331](https://github.com/luismlorenzana/uma-cyberpunk/issues/331)).

## The ship's stores

**The ship has something to spend now** ([#329](https://github.com/luismlorenzana/uma-cyberpunk/issues/329)), on uma-life's shared stores
engine ([uma-platform #463](https://github.com/luismlorenzana/uma-platform/issues/463)) and the upkeep research (uma-platform's
`docs/ecosystem/place.md`). Its two counts are the battle spec's (definition section 8: credits and parts), with the galley's stores as
the third, and each has a bond use and a fight use. They settle at the day's end, on a standing order, so a short session ends with
nothing owed, and nothing moves while the game's closed (`apps/web/src/ship/economy.ts`).

| Store | Starts | Holds | Comes from | Goes on | Its bond use and its fight use |
|---|---|---|---|---|---|
| **Credits** | 60 | No limit | A won fight: a short one 6, a standard one 12, an Operation's 24, a sortie landed 6. A kept part sold at port, 10 | Fitting a room, 40. The bridge's fits. The galley's stores at port, 3 a day's half | The meals the galley's stores make; the fits a sortie flies with |
| **Parts** | 8 | 40 | A won fight: 1, 2 or 3 by its size, and 1 for a sortie. A kept part broken down in the launch bay, 3 | Mending a sortie's wear, 2 each. The bridge's fits | The ship mended; a hull that starts whole |
| **The galley's stores** | 14 | 28 | Bought at port, at the market | Two a day, as the crew eat aboard; one on half rations | A meal aboard; a crew that starts a sortie with its full Power |

**Standing orders,** chosen at the mess: full rations, two of the galley's stores a day; or half rations, one, when every sortie's first
round has a Power less. Run out, and it's half rations until the galley's stocked again: weaker, never anything worse.

**Wear.** A sortie wears the ship: 2 parts mend it, landed or not. What the parts can't pay is wear, and each point takes 4 off the
hull at the start of the next sortie (never below 20), until the day's end finds the parts to mend it.

**What the ship buys,** each once, and kept with the ship:

| | Costs | Does |
|---|---|---|
| **A room fitted** (garden, gym or lookout), one as each pair arrives | 40 credits | A place for the crew off watch, as before; it used to be free |
| **Plating** | 60 credits, 8 parts | A raise goes 2 further on the bridge, and its top 2 higher |
| **Armour** | 60 credits, 8 parts | The hull 6 more |
| **A condenser** | 80 credits, 10 parts | A reroute finds a Power more |

- **Plating helps whoever raises, and never starts a shield higher:** a head start on every side let "close in and fire, every round"
  land the picket, which [#340](https://github.com/luismlorenzana/uma-cyberpunk/issues/340) closes. A test flies every one order with all
  three fits under the picket and every keel ship, and none of them lands.
- **The crew's briefing for a sortie says what the ship brings:** its fits, its wear, and half rations.
- **The launch bay keeps the parts kept from fights,** the Hangar's shelves, where each can be broken down; the market ashore buys them.
  Rigs are still built at a fight's briefing.

## The cutters

**The ship has two cutters** ([#331](https://github.com/luismlorenzana/uma-cyberpunk/issues/331)), the small craft the canon has take a
party down (`games/cyberpunk/hub.md`, "The ship"), and now ship assets you send out, on the stores engine's runs:

| | |
|---|---|
| **A run** | One of the crew takes a cutter out to salvage what the fights left: back after three days or the next fight, whichever comes first, and it never fails |
| **What it brings** | 4 parts and 6 credits, gathered with one tap in the launch bay ("Bring them home") |
| **How many** | Two out at once, one of the crew in each |
| **While she's out** | She isn't aboard: no visit, and the Crew Book says she's on a cutter |

Where a cutter's sent is the choice: the gathering ([#332](https://github.com/luismlorenzana/uma-cyberpunk/issues/332)) adds the freed
worlds' hotspots and extractors as places a run can go.

## The people aboard

The canon's ship has residents as well as crew, and a **Steward** who keeps it running (`games/cyberpunk/hub.md`). The game reads them
from the pack: the Steward as `person/steward`, each resident as `person/resident-<n>` with where she works aboard, and the Steward's
welcome on a pair's first day ([#347](https://github.com/luismlorenzana/uma-cyberpunk/issues/347), the story lane's). Until those are
accepted, the Steward is named by her place, at the mess where rooms are fitted, and any resident the cast already has (someone aboard
with no party) is listed in the Crew Book and the register.

## The pace

Sixty days aboard, held by `economy.test.ts`: a chapter every other day with its road and its objective won, one in three an Operation
with a sortie over it; the galley stocked at every port, twice a week; everything bought as soon as the stores allow it; and half the
kept parts sold. The galley's never short, everything's bought by day 36, the credits never go below nothing, and at day 60 there are
214 left, the parts hold full. That's a few weeks' upkeep in hand and nothing like a hoard: the gathering
([#332](https://github.com/luismlorenzana/uma-cyberpunk/issues/332)) and the ports ([#330](https://github.com/luismlorenzana/uma-cyberpunk/issues/330))
add what's next to spend on.

## Walking figures

Life selects the seasonal walking sprite even during a date. Use the exact sheet and
layout from the shared reader. Signed sheets
open through the game file cache. A missing sheet or a failed load leaves the neutral card
in place. The player has no crew slot.
