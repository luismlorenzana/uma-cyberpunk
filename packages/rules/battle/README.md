# The battle rules

`@cyber/rules-battle` is [the battle spec](../../../docs/rpg/definition.md) as code: pure and seeded, with no dependencies.
Names, pictures and sounds are the app's. The same mission, seed and turns always give the same fight, so a save keeps
only the turns. Every number is in `src/tuning.ts` and `src/rig.ts`.

```bash
pnpm --filter @cyber/rules-battle test
```

The tests play every mission with the game's own players: someone who waits, someone who rushes, someone who taps at
random, someone who chooses well most of the time, and someone who looks ahead.

## What's built

| Spec | Built | Not yet ([#222](https://github.com/luismlorenzana/uma-cyberpunk/issues/222) unless it says) |
|---|---|---|
| **4. A battle** | Turns by Speed, sides and parts, breaks, height, cover, pushing, zones, Charge, counters, Cover, Crossfire, big attacks, Jam | Lock, Take over, doors and lifts. Partners at full |
| **4. Ground that changes** | Floodwater, a live cable, a dropped load. `ground.ts` has oil, fire, smoke, and current through water and grating, tested on its own | `ground.ts` in a turn, and vacuum |
| **5 and 6. Missions** | The last lift, Shift change, The dry lock: cancel, rescue and hold | The other objectives ([#225](https://github.com/luismlorenzana/uma-cyberpunk/issues/225)) |
| **7. Foes** | Machines, soldiers, a Lieutenant who leaves at half Core, the Collared | The lead voice, Heralds, Queens, each people's habit |
| **8. Rigs** | Five slots, weight, what the unit on her back does, salvage | The Chip, the flamer, the lance, Marks |
| **9. Heroines** | Signatures: five shapes and five twists | Stats, habits, the other five of each, the check over all 200 |
| **10 and 11** | – | The crew level, job ranks, partners, the bond's perks |
| **12. Orders** | Go now, Hold that thought | The ship's Orders, and Resonance |
| **13. The bridge** | The picket: one patrol ship, and what breaking her changes below | More than one sortie, and who's at each station counting ([#226](https://github.com/luismlorenzana/uma-cyberpunk/issues/226)) |
| **14. Losing** | Rewinds, and nobody dies | Story and Hard |

The canon's `games/cyberpunk/power.md` and `pages/combat.md` win where they differ from the spec.
