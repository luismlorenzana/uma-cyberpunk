# Uma Cyberpunk: the story brief

> **Retired, except its content contract.** This page described the older Cyberpunk world. The story canon is now
> Cyberpunk's own canon, in `games/cyberpunk/` of the private uma-canon workspace; the live design is the
> [four-act design](campaign-rework.md) and the [Campaign Edition](campaign-edition.md). Its §8, the format the
> story session writes and `packages/domain/src/story/types.ts` reads, stays here. The rest is in git history.

## 8. The content contract (SB8)

The game reads the story from files, the way uma-quest and uma-farm do: the format and its validator live in git, the
content never does.

> **Live since CY9 (D13).** The parser and the check are built: run **`pnpm story:check`** in this repo to validate
> `content/stories/` (it writes `checks.json` beside your files and exits non-zero on any error). The exact format, every
> step's syntax and every rule are in [the manual's story page](../game/story.md). What CY9 settled beyond this sketch:
> `wait` is a number of ms; `flag` is a slug, or `{ flag, set }` to clear one; `file` is `{ file, line }`; `anomaly` is
> `{ anomaly, open }`; `join` and `aboard` are an outfit id; `call` and `battle` are a slug; a file's `id` is its file
> name; worlds give each location `danger`, `needs` and `links` (and optional `x`, `y` for the map); `casting.json`
> holds `leads` (`{ outfit, world, opens?, talent? }`), `crewOrder`, `heroines` and `minor`; any file may carry a
> `layer`; a mission may name the `scenario` the game builds for it. **Since CY11 (D15):** `casting.json` may carry
> `roles`, each Uma's authored role by outfit id (`{ "1001": "medic" }`; `vanguard`, `striker`, `gunner`, `netrunner` or
> `medic`); an Uma untagged takes her running style's (Front Striker, Pace Vanguard, Late Gunner, End Netrunner), so tag
> every Medic. **Since CY10 (D14):** a `battle` step is its scene's last step; what follows goes in a scene triggered
> `after` the mission. **Since CY13 (D22):** bond scenes are live: `bonds/<outfit>.json` (scenes at ranks 2, 4, 6, 8,
> 10, and an `epilogue`), the `captain` step (two or three answers in a tone, with rapport) and the `path` step (Trust or
> Heart, at rank 8), `bondGates` in the casting, and `{captain}`, `{they}`, `{them}`, `{their}`, `{theirs}`, `{they're}`
> in any line ([the manual's captain-and-bonds page](../game/captain-and-bonds.md)). Further changes are logged and this
> section updated.

**Where the files live** (the ignored `content/`, on the same disk as the repo, so both sessions see them):

```text
content/stories/                 ignored by git; the story session's
  world-notes.md                 the world with its names (the nameless version is docs/design/world.md, in git)
  casting.json                   leads, crew order, heroines by faction and Hold, guests, rivals, minor characters
  worlds/<worldId>.json          a world: its name, look, mood, locations (the map's nodes), factions present
  chapters/<chapterId>.json      a chapter: its leads, world, number, danger level, keys, scenes, missions, debrief
  log/<fileId>.json              a Log File: its lines, which are redacted, and what fills each in
  calls/<callId>.json            a Call: the question, the voters' arguments, the branches
  reviews.json                   the owner's verdicts, if the owner reviews here
```

**Ids.** An Uma is her **outfit id** from master data (a sister shares her base Uma's character id, so never the
character id alone). A heroine is her **board id** from the Ranker. Everything ours (worlds, places, chapters, scenes,
missions, Files, Calls, minor characters) has a short lowercase slug of your choosing that never changes once used.
Names, portraits and busts come from master data at run time, so the files never repeat them.

**A chapter, sketched:**

```jsonc
{
  "schemaVersion": 1,
  "id": "w1-ch1",                       // a slug, ours
  "world": "w1",
  "leads": [1001],                      // outfit ids: one lead, or two for crossed paths
  "number": 1,                          // 1 = her Chapter 1, which ends with "aboard"
  "danger": 1,                          // the recommended squad level
  "needs": [],                          // keys, each named on the world's map: "chapter:…", "mission:…", "file:…"
  "scenes": [
    {
      "id": "w1-ch1-s1",
      "place": "w1-docks",               // a location on the world's map
      "trigger": { "arrive": "w1-docks" }, // or { "after": "mission-id" }, { "talk": "place-id" }
      "cast": [{ "outfit": 1001 }],
      "steps": [
        { "line": { "speaker": 1001, "text": "…" } },               // 160 characters at most
        { "slot": { "lines": { "1002": "…", "1003": "…" }, "fallback": "…" } },  // an interjection slot (TC51)
        { "choice": [{ "text": "…", "lead": "lead-id", "then": [] }] },          // a Lead as a one-tap choice
        { "narrate": "…" }
      ]
    }
  ],
  "missions": [
    {
      "id": "w1-ch1-m1",
      "place": "w1-underlevels",
      "objective": { "kind": "defeat-leader" },   // defeat-all, defeat-leader, free-leader, reach, hold, escort, hack
      "brief": "…",                                // what the map looks like, for the game session to build
      "enemies": [
        { "slot": "boss", "pool": ["board-id"] },
        { "slot": "regular", "job": "gunner", "count": 3, "faction": "steel-muster" }
      ],
      "fixedSquad": null,                          // or outfit ids, for a flash-forward (TC32)
      "side": [{ "kind": "hack", "gives": "lead-id" }]
    }
  ],
  "debrief": { "steps": [] }                       // the scene aboard after the chapter (TC51)
}
```

**Step kinds:** `line`, `slot`, `narrate`, `thought`, `emote`, `wait`, `choice`, `flag` (set a story flag), `lead`
(gain a Lead), `file` (fill in a File's line), `anomaly` (open or close one), `join` (a crew Uma comes aboard),
`aboard` (the lead comes aboard: Chapter 1's last step), `call` (hold a Call) and `battle` (play a mission). They follow
uma-quest's chapter format (`packages/domain/src/story/script.ts` there) and uma-farm's steps, so the runner and the
checks are proven ones.

**The stand-in.** Git holds an invented stand-in world and chapter with made-up ids (as uma-farm's 9000001–9000003),
so the game runs end to end before your first file lands, and the dev server falls back to it when `content/` is empty.

**Review (D17).** The owner reads, plays and judges the story in **the Cyberpunk Story Sandbox**, a local page in this
repo ([its design](story-sandbox.md)): `pnpm stories`, then http://127.0.0.1:4322. It reads `content/stories/` with the
game's own parser and check, so what it shows is what the game plays, and the owner's verdicts land in
`content/stories/reviews.json`, which you read before each next layer. It's the sibling of uma-quest's and uma-farm's
sandboxes. The game itself still plays the story end to end through the dev server.
