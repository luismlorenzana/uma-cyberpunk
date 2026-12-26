# The fights on screen

The screens for [the battle spec](../../docs/rpg/definition.md): three ground missions, the bridge fight over the last one,
the bench and the Hangar. They draw what [the rules](../../packages/rules/battle/README.md) decide and never work out a
number of their own. Last played from start to finish on 26 December 2026, at 844×390 and 667×375.

## What's here

| Piece | Spec | Taken by |
|---|---|---|
| `Battle.tsx`, `director.ts`, `view.ts`, `ui/`: the fight, its taps, its forecast, the camera, and a turn played out | Sections 4, 5 and 15 | [#223](https://github.com/luismlorenzana/uma-cyberpunk/issues/223) |
| `board/`: the port and everyone on it, drawn in code on uma-stage's look | 15 | #223 |
| `lesson.ts`: hints, and the turn that mattered after a loss | 5, 14 | #223 |
| `staging/last-lift.ts`, `shift-change.ts`, `dry-lock.ts`: each mission's place, goal and radio lines | 5 | #223, then [#225](https://github.com/luismlorenzana/uma-cyberpunk/issues/225) |
| `hangar.ts`, `ui/hangar.tsx`, `ui/bench.tsx`: building a rig, and one arm before a short mission | 8 | #225 |
| `Bridge.tsx`, `board/sky.ts`, `staging/picket.ts`: the bridge fight, and what it leaves for the ground | 13 | [#226](https://github.com/luismlorenzana/uma-cyberpunk/issues/226) |
| `next.tsx`, `StoryBattle.tsx`: how the shell opens the fights, and a scene's `battle` step. They become the app's `src/battle/extension.tsx` | 17 | #223 |
| `sound.ts`: sounds made in code, silent behind `SOUND_ON` until sound comes back | 15 | #223 |
| `cast.ts`, `words.ts`: invented names, and the words for parts and moves | 15, 17 | #223, from the pack |
| `Slice.tsx`, `dev/`: a page with every fight on it, and a driver that plays them by taps | 17 | Dropped once the app can open a fight |

## What it used from the old app

Nothing but its packages, so it moves as it is:

- `@cyber/rules/battle` (it was `@cyber/rpg`). The imports here already say so
- `@luismlorenzana/uma-stage` 0.10.0 (`TurnedStage`, and `/look`), `three` 0.187.0 and `react` 19
- `dexie` 4, only in `Slice.tsx`, to keep a fight through a reload until the shell's save does
- `ui/rpg.css` stands alone, and takes the shell's theme colours when they're there

**To see it** before a packet takes it: put the folder in a Vite app that has those packages, serve it, and open
`dev/index.html`. `?debug` adds `__start(title)`, `__turn(turn)` and `__fly(orders)`, which play by taps, and `__look()`.
Its tests are `rpg.test.tsx`: 34, all passing when it moved here.

## What to change as it's taken

- **Five on the board, always.** Shift change seats three, but the canon's `games/cyberpunk/power.md` and
  `pages/combat.md` allow fewer than five only in her opening. The canon wins, so #225 seats five there.
- **Where each fight sits:** `games/cyberpunk/battle.md`, "The acts in Operations", gives the order. The spec's section 5
  was written before it.
- **What a beaten soldier does.** Here she comes apart into light, and the canon says she's freed and goes home. `fateOf` says
  which: only machines and Queens come apart.
- **The rules have grown since.** No screen here shows ground that changes, the new terminals, or anything she's learned: a skill's
  button, a Chip, a second move, a pair's, or who goes next. Nor do they call a name or give the ship's Orders. `painted`,
  `afterwards`, `calls`, `dropIns`, `smashes`, `pairMoves`, `canPick` and `cantSay` say what there is to show, and `battleOf`
  starts a fight from the engine's order.
- **Every radio line is a stand-in,** eight words at most. The pack's own calls replace them.

## What playing it showed

- **The bridge matters.** With three parts broken, the gate below stood at 10 of 46 at the end; with nothing broken, at 2.
  Both were won by the game's own best player, so a person will find the second one very hard.
- **Taps that go wrong are bodies in front of tiles.** Two were fixed on the way here: helping up somebody who knelt behind a
  crewmate, and walking to a lit tile behind a foe out of reach. Look for more of the same on a real phone.
- **Not checked:** a real phone, how long a person takes, and the bridge held upright since it was ported.
