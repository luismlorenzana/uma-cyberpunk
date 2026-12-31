# Chapters

Sources: `pages/bonds.md`, `games/cyberpunk/index.md`, `games/cyberpunk/player.md`,
the shared Life definition and the pack's pieces list. The pack supplies all scenes,
chapter titles, names and choices. Its accepted layer takes priority over stand-ins.

## The opening

The release list supplies the first choice. Keep her id through the shared first day
and both parts of her chapter. Her second part contains the opening encounter. A win
leads to her page, then the day. Meeting and friendship still use Life's calls.

The calendar can introduce the next four in any order. The book's search, suggestions
and introductions are alternate ways to find a page. Her page and Chapters → Party
use the same saved scenes. A chapter costs no watch and grants no relationship tier.

## Phone pace

From a fresh title, use the shared reader's clock. Keep the first answered choice
within two minutes, a win within five, her page within eight, clear words throughout
and a calendar with something to do with her today within twenty. Record three
consecutive passes on the local release pack. Play the losing route too. Use the
same rules, timings, save and scenes a player gets. Keep captures and pack contents
local. See [the phone bar](https://github.com/luismlorenzana/uma-platform/blob/main/docs/ux.md#the-playthrough).

Run `pnpm --filter web play --packs <folder> --three` after building the local pack.
Use the golden pack built outside every repo. Each save, both completed scenes and the active opening must match
the supplied digest at the first fight. Keep the three verified digests and the four times per run.
The run ends in failure if any deadline or route fails in any of the three saves.
The default build keeps a separate invented save so public CI can run without private files.
The minute-ten language check is part of `pnpm lint`. Check terminology in context as
well. In the first battle, a forecast explains the effect before a tap can spend a turn.

New installs show a complete line per press. Saved reading speeds still apply. Use the quick
battle pace for the opening unless the player has chosen a speed. Keep every choice, line and
answer. Measure from the title through the encounter, including the time it takes to load.
The opening has a two-turn win and a four-turn deadline (docs/rpg/definition.md §5).
Keep the failure path in the same phone check. The short route needs no pickup screen.
A win with salvage still lets the player collect it before replying.

On the fresh 27 December pack, three consecutive new saves reached the answered choice at
1.6 / 1.6 / 1.6, opened the fight at 4.2 / 4.3 / 4.3 and won at 4.9 / 5.0 / 5.0.
Her page appeared at 6.7 / 6.8 / 6.8 and the calendar at 10.5 / 10.5 / 10.5. All three
passed the language, loss and reload checks. These are minutes on the shared reader clock.

Each call is private until all five solo chapters have ended. The leader's gathering
then opens the group's conversation. That conversation opens Act I.

## Act I

Play each chapter's steps in pack order, resuming at the first unfinished scene.
Check the pack's prerequisites against completed scenes or completed chapters.
Use the existing encounters for the road and objective of each of the three missions.
When both parties finish their last mission, their shared boarding admits both crews
at once. The roster and [ship](ship.md) read that same progress after a reload.

## After Act I

Every chapter after Act I plays when its requirements are met, never on a date ([#227](https://github.com/luismlorenzana/uma-cyberpunk/issues/227),
`apps/web/src/chapters.ts`). Nothing about a chapter is written in code but where the pack keeps it: its title, act, steps, who leads it
and what it needs all come from its piece, released or golden.

| Where | The chapters a party's route lists, after its Act I |
|---|---|
| **The party's own** | `party/<n>/aboard`, its first days on the ship |
| **Its pair's** | `pair/<p>/crossing`, `expedition` and `homecoming`, the ten together (boarding is Act I's) |
| **Its home's** | `home/<system>/capital` and `node`, its system's capital and its node |
| **The story's own** | `story/reveal`, `finale-1`, `finale-2` and `ending`, the game's own ending |

- **In the pack's order of acts,** each with what it needs, in the pack's own titles: "Finish" the chapters it comes after. One opens the
  moment all of them are done, and the route offers it to play.
- **Whoever it names first leads it,** for a home's or the story's chapter as for a party's: her party plays its fights.
- **A chapter carries on after a fight or a reload** at its first unplayed step, whatever kind it is; the first day and the openings have
  their own way on, and a party's chat is played from the route.
- **What a chapter needs is the pack's, literally.** A capital opens once its home's eight parties are aboard and the finales once every
  node's freed, so the whole campaign is every party's: the route lists all forty.
- **The game's own ending** is `story/ending`, after the second finale. Played, it's what the shared record needs for the true ending.
- **The true ending is the shell's,** offered on its Light screen once the game's ending is played and all six sides are lit, so no route
  lists it.
- **Chats** are the engine's Talks, in the menu whenever a party has one open. They cost no watch: Life only hears a story being done.

## The two sides of the shared record

See the canon, `pages/soul.md` (the six sides), and the Platform contract for the shared record.

- **Heart** follows the closest bond. Each earned tier adds one fifth. True Love with any one companion fills it. The player can choose whom to get close to.
- **Deed** is the Operations, as the canon has it: the systems freed and the acts, half each, so it fills across the whole campaign
  ([#384](https://github.com/luismlorenzana/uma-cyberpunk/issues/384), `deedOf` in `apps/web/src/sides.ts`). Wins alone add nothing.

  | Half | Counts | Each |
  |---|---|---|
  | **The systems freed** | Each of the five capitals, once the fight that frees it is won (its Herald, `capital-<system>`) | A tenth |
  | **The acts** | Act I: a pair's boarding played. Act II: the reveal played. Act III: any pair's homecoming played. Act IV: the first node freed (an outer Queen beaten), so its scene plays before the ending, not on top of it | An eighth |

  It's read from the save as it stands, without the pack, so an older save counts what it's already done. A side only ever fills: the
  shared shell keeps the best each side has reached.

The shared shell keeps the best progress for the signed-in account. It waits for a free moment at home to offer a side scene. The true ending requires the ordinary ending here and both sides from all three games.
