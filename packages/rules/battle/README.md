# The battle rules

`@cyber/rules/battle` is [the battle spec](../../../docs/rpg/definition.md) as code: pure and seeded. Two files know
uma-engine: `contract.ts`, and only its types, and `save.ts`, the battle's part of the save. Names, pictures and sounds are the
app's. The same mission, seed and turns always give the same fight, so a save keeps only the turns, and reads a whole fight back
in a few milliseconds. Every number is in `tuning.ts` and `rig.ts`.

```bash
pnpm --filter @cyber/rules test
```

The tests play every mission with the game's own players: someone who waits, someone who rushes, someone who taps at
random, someone who chooses well most of the time, and someone who looks ahead (`players.ts` has the first four). To see how
hard a mission is before and after a change, ask the simulator:

```bash
SIM=dry-lock N=200 G=0.75,1 pnpm --filter @cyber/rules test simulate
```

## What's built

| Spec | Built | Not yet, and who builds it |
|---|---|---|
| **3. What carries** | Inside an Operation (`operationOf`), what broke on a board comes in cracked on the next, with the Charge left (`wornBy`, `CARRIED_SHARE`), kept in the save (`carried`); the one stop, the ship's or the ground's (`groundStop`); and two parts kept of what was left whole (`rpg/finish`'s `keep`) | – |
| **4. A battle** | Turns by Speed, sides and parts, breaks, height, cover, pushing, zones, Charge, counters, Cover, Crossfire, big attacks, every hack, every terminal | – |
| **4. Ground that changes** | All of it: oil, fire, water, live ground, smoke and airlocks, with the barrels, pipes, blasts and cables that set them off. `painted` gives a forecast the whole chain | – |
| **5 and 6. Missions** ([Operations](../../../docs/operations.md)) | The last lift, Shift change, The dry lock. The canon's seven objectives: defeat all, defeat the leader, free the leader, reach, hold, escort and hack. A board for every fight in the first release's chapters (`missions/operations.ts`, `missions/chapters.ts`), two linked boards for a pair's ten (`linked`, `managed`), and a landing to choose at the briefing. Every shared story board met each party's own way, by its system's ground and by which of its sister pair it is (`twistOn`). Three contracts, repeatable with a new twist each time (`missions/contracts.ts`, `twisted`), with Mutes on a beat, a lift and an airlock's vacuum on them. On screen in [the app](../../../apps/web/src/battle/README.md), briefed, with the Hangar between missions | – |
| **7. Foes** ([their page](../../../docs/foes.md)) | Machines and their orders, soldiers and their lead voice, Lieutenants and how they come back, Heralds, all ten peoples' ways (the tenth as the book set it), fates, a lead fight for every people's Lieutenant (`missions/lieutenants.ts`) and every pair's Herald with both Lieutenants back (`missions/heralds.ts`), with the story's own foes on the board (`castOn`), the Collared. The five capitals' Heralds, and the ten Queens, whose rigs are part of the board (`missions/last.ts`), each outer Queen again in the Hush (`hush`), and a board for every story fight, the finales' included (`boardFor`) | Which Queens the game's finales put together ([#227](https://github.com/luismlorenzana/uma-cyberpunk/issues/227)) |
| **8. Rigs** | All six slots, every arm and its charged move, weight, what the unit on her back does, the four Marks, salvage | – |
| **9. Heroines** | A sheet each: five stats, 20 habits, 100 signatures, and `checkCast` over all 200 | The real 200, from the pack ([uma-platform #276](https://github.com/luismlorenzana/uma-platform/issues/276)) |
| **10. Levels, jobs, partners** | The crew level, job ranks, all 25 skills, partners and their own move. All of it kept in the save and brought to every story fight with her sheet, and the Chip (`crewbook.ts`) | – |
| **11. Bonds** | The four perks, what a mission takes, and the moments a fight hands back, through uma-engine's contract (`contract.ts`) | – |
| **12. Orders** | All six, and the rooms aboard that give three of them | The rooms ([#220](https://github.com/luismlorenzana/uma-cyberpunk/issues/220)) |
| **13. The bridge** ([its page](../../../docs/bridge.md)) | The picket, and a keel ship over each capital (`warship`), and what breaking either changes below. Four stations, each with what her job and one of her stats add there (`knacks`, `edgeOf`), the sortie in the save until the board below it begins, the Operation's repair stop (`repaired`), and the canon's six cues, each with something of yours to protect (`Ward`) and its board below | The book's other sorties, on these rules, when their chapters are written |
| **14. Losing** | Rewinds, the way out for whoever knelt, and Story, Standard and Hard | – |

The canon's `games/cyberpunk/power.md` and `pages/combat.md` win where they differ from the spec.
