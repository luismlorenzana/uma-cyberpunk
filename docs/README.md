# Uma Cyberpunk's specs

One page for each system: `docs/<system>.md`. Code and tests cite these pages by path, never a record id.

- **A page opens with "The short answer":** what the system is and what it's for, in a few lines a player would understand. The
  detail comes after.
- **It cites the canon by path,** such as `games/cyberpunk/index.md` in uma-canon, and never copies canon or story text. Where they
  differ, the canon wins.
- **It changes in the same commit as the rule it describes.** There's no decision log.

| Page | System |
|---|---|
| [pillars.md](pillars.md) | The four pillars, reviewed against the game as built: where each stands, its gaps ranked, and the packets that come next |
| [foes.md](foes.md) | Who you fight: the ranks, each people's one way, and what becomes of them |
| [bridge.md](bridge.md) | The bridge: a sortie, the four stations and who's at them, and what it changes below |
| [operations.md](operations.md) | Operations: the seven objectives, the first release's boards, two linked boards, and what goes before and after a mission |
| [rpg/definition.md](rpg/definition.md) | The battle: on the ground, from the bridge, and what goes between them. [With things to try](rpg/previews/definition.html) |

## Uma Design's numbers

uma-platform's **Uma Design** (signed in at https://uma-platform.web.app/design) charts each game's mechanics from numbers the
game exports, never typed by hand. `pnpm design:export` writes Cyberpunk's to `.cache/design/design.json` (ignored by git), and
uma-platform's `node tools/design/sync.mjs push` reads it from there.

- **What's in it:** charts computed from the real rules and the game's own players, each with a stable id, its pillar, and the
  spec page its numbers come from: how often a standard mission is won by how well you choose, and what each job costs in
  Charge ([the battle](rpg/definition.md), §4); what the crew's level has given level by level, and the missions before each job
  rank and partner rank (§10); what a mission takes from her Morale (§11). Then Life's tuning with Morale's own numbers
  (`apps/web/src/morale.ts`), from which uma-platform draws what time together fills, her road's pace and Life's simulator
  ([Morale aboard](life.md#morale-aboard)). And the place you run ([the ship](ship.md)): what each of the ship's stores starts
  with and holds, what a won fight pays, what the ship buys, what a freed world's hotspots give and hold, and the ship's credits a
  day at a time over three months with and without the gathering, from the same steady player the pace tests use
  (`apps/web/src/ship/pace.ts`); with the stores' numbers whole beside the charts.
- **Numbers and the rules' words only:** no story text, no names and no mission ids.
- **Where it's built:** `apps/web/src/design/design.ts`, beside the app because Morale's tuning is the app's, and its test holds
  every chart to its shape and its spec page to a file that exists. A packet that changes a number changes the chart with it;
  one that adds a mechanic worth seeing adds its chart there.
