# The fight on the phone

The screen for [the battle spec](../../../../docs/rpg/definition.md), sections 4, 5, 14 and 15. It draws what
[the rules](../../../../packages/rules/battle/README.md) decide and never works out a number of its own.

## How it's put together

| Part | What it does |
|---|---|
| `extension.tsx` | How the fight joins the shell: its part of the save, a scene's `battle` step, and the page below. All of it loads on demand |
| `StoryBattle.tsx` | A scene's fight. It begins or picks up the one in the save, and hands the scene its report. A chapter's fight is briefed first, and a pair's is two linked boards, one five after the other ([Operations](../../../../docs/operations.md)) |
| `boards.ts`, `brief.ts`, `ui/brief.tsx` | Which board a chapter's fight is on, and the briefing: the pack's `brief/<n>`, who goes in which seat, where they come down, who needs time aboard, and what the first five left the second board. The pack's `board/<n>` and `hint/<n>` close a chapter's fight, won or lost |
| `hangar.ts`, `ui/hangar.tsx` | The Hangar, between missions: five rigs, five slots, and what came home from the fights before on the shelves |
| `Sortie.tsx`, `Bridge.tsx`, `board/sky.ts`, `staging/picket.ts` | A sortie from the ship's bridge ([the bridge](../../../../docs/bridge.md)): four of a pair at the stations, the fight up there, and the other five down to the board below. The developer page flies the picket too |
| `Battle.tsx` | The fight itself: the taps, the forecast, the pause, and how it ends |
| `plan.ts` | What a tap means, what else could go into a turn, and what's lit while you choose. Pure, and it never offers a turn the rules would refuse |
| `outcome.ts` | What a turn would do, in a few short lines read off the turn itself |
| `director.ts` | Plays out what a turn did, cue by cue. Skip it, and the fight's the same |
| `board/`, `view.ts` | The place and everyone in it, drawn in code on uma-stage's `SceneStage`, and the one camera. `yard.ts` builds any mission's place from its data, `ground.ts` draws what's spilled, lit or live |
| `staging/` | One file a mission: its place, its goal in words, what's worth saying and when, and how it ends |
| `cast.ts`, `going.ts` | Who's who. A Heroine's name and colours come from the pack, and a foe's from her rank or what she carries |
| `radio.ts` | What's said on the channel |
| `lesson.ts` | The hint after a poor turn, and the turn that mattered after a loss |
| `words.ts`, `ui/` | The names of things, and the panels |
| `sound.ts` | Sounds made in code. The shell's one switch is off, so nothing plays and no audio is opened |

**In the save** a fight is how it began and the player's own turns (`rpg` in `@cyber/rules/battle`). The rules read the whole of it
back each time, in a few milliseconds, so a turn they won't take never gets in. Close the game and it opens at the same turn.

## What she says

Her words are hers. They're `line` pieces, `heroine/<her>/battle/<name>`, read before the board opens:

| Name | When |
|---|---|
| `first-1` to `first-6` | The first fight's lessons, in order: side, facing, holding, two of them, high ground, won |
| `out/<n>`, `part-lost/<n>`, `cover`, `together/<n>`, `kneel`, `break`, `hit/<n>`, `win` | What's just happened, the most telling first. A plain hit is mentioned one time in three |

**She says nothing the pack doesn't have.** The lines written in `staging/` are only heard in the invented game, which has no pack.
What her story could still add is in [#253](https://github.com/luismlorenzana/uma-cyberpunk/issues/253).

## Looking at it

- **In the story:** a new game's second scene ends in the first fight, and with no pack the invented scene has it in the middle.
- **Any fight, as often as you like:** open the game once with `?dev=1`, then go to `/rpg`. Nothing there is saved.
- **`window.__rpg`** is there on that device, and in a browser a script drives: `run(ms)` steps the board by hand when a page draws no frames, and `unit(id)` and
  `tile(x, z)` say where to tap.
- **Everything learned,** on that page, gives you five who know every skill, a signature each, and the whole ship behind them.
- **`pnpm --filter web feel`** plays them in a real Chrome, at both phone sizes and the smallest and largest text. It loses the first
  fight, wins it, plays all six to their ends by turns picked at random to find anything the board can't show, and holds every
  screen to
  [one feel](https://github.com/luismlorenzana/uma-platform/blob/main/docs/ux.md). It runs with `build`.
- **`pnpm --filter web play`** plays the game from its title as a person would, in real time and with real presses, and
  wins and loses the first fight on the way. It runs with `build`, on the invented story; `--packs <folder>` plays a real one. `--record <folder> --fight` keeps five pictures of it. A pack's pictures and words stay out
  of git.
