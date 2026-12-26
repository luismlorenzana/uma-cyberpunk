# @cyber/rules

Uma Cyberpunk's own rules: its battle, and later what its calendar adds to Life's. Pure and seeded, with no React, no storage and
no clock, so the same seed and the same turns always give the same answer.

| Door | What |
|---|---|
| `@cyber/rules/battle` | [The battle](battle/README.md): the fights on the ground and from the bridge |

```bash
pnpm --filter @cyber/rules test
```

A rule cites the spec page it comes from (`docs/`), never a record id. The battle's part of the save is a uma-engine `Module` with
the id `rpg` (`battle/save.ts`). The app loads it as the game opens, outside the first load.
