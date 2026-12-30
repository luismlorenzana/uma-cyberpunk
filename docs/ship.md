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

On Wednesday and Saturday during free watch, a ready boat can reach a liberated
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

## Walking figures

Life selects the seasonal walking sprite even during a date. Use the exact sheet and
layout from the shared reader. Signed sheets
open through the game file cache. A missing sheet or a failed load leaves the neutral card
in place. The player has no crew slot.
