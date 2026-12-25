# Campaign edition frame

The [GH8A release and profile contract](edition-release-boundary.md) governs successor books and saved archive retrieval. The GH6 re-cut record (`books/cyberpunk/briefs/edition-story-debrief.md` in the story home) describes the pending 40-party Campaign Edition. The 50-party figures below describe the previous edition.

GH1 builds the private edition preview through sister-party boarding. The four-act campaign remains the Home Screen entry. The edition uses the same dialogue player, map renderer and battle reducer, and its device progress has its own storage key. Story and publisher inputs for the existing campaign keep their current selection and format.

## Player flow

- Pick a home system, then any of its ten parties. Switch to its sister party directly. Each party shows five equal seats, with the one Leader star selected when the party opens. Any member can play Home and Errand.
- Home uses one choice of three or four branches, each with dialogue, followed by the closing scene. Errand follows Home. All five errands unlock the party reunion. There are no Prologue battles.
- Reunion unlocks First Strike, the Collar operation and the lieutenant operation in sequence. The briefing shows Story's map description. Four squad slots and one guest slot field the same five party members. The star has no combat effect.
- Clearing both sister parties' lieutenant operations unlocks the shared boarding chapter. Finishing it commits both boarding flags together and admits the ten members to [Homestretch Roster, Quarters and Engineering](edition-housing.md). The edition checks those flags before the pair can enter Act II. The remaining ship systems, capitals, expeditions and finale belong to GH3.

The issued roles reuse the 43 available outfit roles. For the remaining outfit seats the five roles rotate by party number, and the four board seats fill the other roles in board order. Each party has one Vanguard, Striker, Gunner, Netrunner and Medic. Their ship jobs are Engineer, Mechanic, Navigator, Signals and Medic respectively. Boarding and the party card preserve the Leader star independently of these assignments.

## Story intake and release

The importer reads the private edition's `stories/casting.json`, `stories/worlds/`, `stories/chapters/`, `registers/parties.json`, `registers/enemies.json` and `registers/plan.json`. It accepts the shared Story schema and recognizes bare edition chapter IDs in `needs`. The complete plan verifies those dependencies even across an incomplete Story drop. The compiler checks the frozen party and pair relationships, enemy slots, the declared chapters, home choices, mission aftermath, and boarding flags.

Use the same commands for later drops. The output goes to the ignored `content/edition-release` directory by default.

```powershell
pnpm campaign:edition check --dir <private-edition-root> --frame
pnpm campaign:edition pack <edition-release> --dir <private-edition-root> --frame
pnpm campaign:edition select <edition-release> --frame
```

Use `--frame` to fill missing Prologue and Act I chapters with generated preview scenes. Leave it off for Story previews. An authored chapter replaces its placeholder on re-import. The pack keeps the full plan, so missing Story chapters can show their status. Frame and authored previews use separate device progress. Progress also separates different Ranker revisions. Paused chapters and battles retain their exact immutable release and resume against its archived pack.

The private content endpoint serves the edition only when `CYBER_EDITION_PACK_DIR` is configured with the edition release root. Set an absolute path for local review. Open `/campaign/edition` in Vite dev or an explicitly enabled preview build. To build a preview use `vite build --mode edition-preview`. Use a matching private API and Vite's preview proxy. A normal production build excludes the route and retains `/campaign` as its default.

The pack uses its own `edition/selected.json`, `edition/releases/` and hash-addressed `edition/files/` paths. The private API addresses pinned archives by release ID with a stable URL suffix so a paused chapter can use its original pack after a re-import. Selection verifies each page. The client verifies the page SHA-256 hashes and parses the Story documents before play. Output stays in the private pack directory.

## Scenario handoff

The generated frame uses a labelled preview layout. Authored Act I requires a validated board for every mission. [GH2 defines all 150 Act I boards](edition-wave-one.md) by chapter ID. Private scenario inputs can use `--scenarios <directory>`, with one `<mission-id>.json` per authored layout.

| Field | Value |
| --- | --- |
| `map` | A battle map with five squad spawns and enough enemy spawns |
| `objective` | A battle objective of the Story mission’s kind, with board parameters such as a target tile, terminal count or rounds |
| `regulars` | Number of unnamed rank-and-file enemies, within the map’s available spawns |

The game adds named opponents from the mission’s boss slugs and fills rank-and-file slots from that people and the Mutes. The rescue target is separate from named boss slots. `free-leader` uses a protected civilian and an adjacent latch action. An `escort` map specifies the party member named in the briefing as one of the five seats. The battle reducer requires the marked unit to reach the exit. The mission launcher validates every imported Act I scenario against the fixed party and objective. On victory, the aftermath opens. A failed operation can be retried without advancing the chapter.

GH2 replaced the preview layouts and verified the authored route. The [edition design and rollout](../design/campaign-edition.md) records the state of the later chapters, Homestretch and the installed app.
