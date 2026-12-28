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

## The two sides of the shared record

See the canon, `pages/soul.md` (the six sides), and the Platform contract for the shared record. In the first release:

- **Heart** follows the closest bond. Each earned tier adds one fifth. True Love with any one companion fills it. The player can choose whom to get close to.
- **Deed** takes three different battle wins. Each distinct encounter in the win ledger counts once, for a third. A loss, a retreat and another win at the same address add nothing. Earlier saves contribute their existing wins.

The shared shell keeps the best progress for the signed-in account. It waits for a free moment at home to offer a side scene. The true ending requires the ordinary ending here and both sides from all three games.
