# The battle rules

`@cyber/rules/battle` is [the battle spec](../../../docs/rpg/definition.md) as code: pure and seeded, with no dependencies.
Names, pictures and sounds are the app's. The same mission, seed and turns always give the same fight, so a save keeps
only the turns. Every number is in `tuning.ts` and `rig.ts`.

```bash
pnpm --filter @cyber/rules test
```

The tests play every mission with the game's own players: someone who waits, someone who rushes, someone who taps at
random, someone who chooses well most of the time, and someone who looks ahead. To see how hard a mission is before and after a
change, ask the simulator:

```bash
SIM=dry-lock N=200 G=0.75,1 pnpm --filter @cyber/rules test simulate
```

## What's built

| Spec | Built | Not yet, and who builds it |
|---|---|---|
| **4. A battle** | Turns by Speed, sides and parts, breaks, height, cover, pushing, zones, Charge, counters, Cover, Crossfire, big attacks, every hack, every terminal | Partners at full ([#243](https://github.com/luismlorenzana/uma-cyberpunk/issues/243)) |
| **4. Ground that changes** | All of it: oil, fire, water, live ground, smoke and airlocks, with the barrels, pipes, blasts and cables that set them off. `painted` gives a forecast the whole chain | – |
| **5 and 6. Missions** | The last lift, Shift change, The dry lock: cancel, rescue and hold | The other objectives ([#225](https://github.com/luismlorenzana/uma-cyberpunk/issues/225)) |
| **7. Foes** | Machines, soldiers, a Lieutenant who leaves at half Core, the Collared | The lead voice, Heralds, Queens, each people's habit ([#224](https://github.com/luismlorenzana/uma-cyberpunk/issues/224)) |
| **8. Rigs** | All six slots, every arm and its charged move, weight, what the unit on her back does, the four Marks, salvage | – |
| **9. Heroines** | A sheet each: five stats, 20 habits, 100 signatures, and `checkCast` over all 200 | The real 200, from the pack ([uma-platform #276](https://github.com/luismlorenzana/uma-platform/issues/276)) |
| **10. Levels, jobs, partners** | The crew level, job ranks and all 25 skills | Partners ([#243](https://github.com/luismlorenzana/uma-cyberpunk/issues/243)) |
| **11 and 12. Bonds and Orders** | Go now, Hold that thought | The bond's perks, the ship's Orders, and Resonance ([#243](https://github.com/luismlorenzana/uma-cyberpunk/issues/243)) |
| **13. The bridge** | The picket: one patrol ship, and what breaking her changes below | More than one sortie, and who's at each station counting ([#226](https://github.com/luismlorenzana/uma-cyberpunk/issues/226)) |
| **14. Losing** | Rewinds, and nobody dies | Story and Hard, and the way out for whoever knelt ([#243](https://github.com/luismlorenzana/uma-cyberpunk/issues/243)) |

The canon's `games/cyberpunk/power.md` and `pages/combat.md` win where they differ from the spec.
