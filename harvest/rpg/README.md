# The bridge

The last of the old screens. The fight on the ground is in the app now: [the board, the taps and the
missions](../../apps/web/src/battle/README.md). These two were played from start to finish on 26 December 2026, at 844×390 and
667×375, before the app they ran in was deleted.

| Piece | Spec | Taken by |
|---|---|---|
| `Bridge.tsx`, `board/sky.ts`, `staging/picket.ts`: the bridge fight, and what it leaves for the ground | [Section 13](../../docs/rpg/definition.md) | [#226](https://github.com/luismlorenzana/uma-cyberpunk/issues/226) |
| `ui/bridge.css`: how it looks, over the app's `ui/rpg.css` | 15 | #226 |
| `bridge.test.tsx`: what it's held to | | #226 |

The Hangar was here too, until [#291](https://github.com/luismlorenzana/uma-cyberpunk/issues/291) took it into the app, between
missions.

**To take one,** move its files to the same place under `apps/web/src/battle/`. The imports already point there.

## What to change as it's taken

- **Names come from the cast.** `nameOf`, `seatOf` and `SEATS` are gone: a component calls `useCast()`, and the bridge needs to be
  given who's at each station.
- **The fight's in the save.** The bridge kept its rounds in a database of its own. `rpg` in the rules has a place for how it went
  (`approach`), and none yet for one that's on.
- **It has to pass the feel check:** 44 points for anything pressed, 10 pixels for the smallest word, and still when asked. The
  bridge's stations are smaller than that. The Hangar's were too, and were mended as it was taken.
- **Two Orders, never three,** and five on the board.

## What playing it showed

- **The bridge matters.** With three parts broken, the gate below stood at 10 of 46 at the end; with nothing broken, at 2.
  Both were won by the game's own best player, so a person will find the second one very hard.
- **Not checked:** a real phone, how long a person takes, and the bridge held upright since it was ported.
