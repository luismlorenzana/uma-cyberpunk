# Ranked roster implementation roadmap

The live four-act campaign uses the 50 ranked groups and Story’s approved relationships and placements. It uses the existing campaign entry, station, calendar, equipment, ship command and tactics systems.

## Scope and decisions

- The active personal cast is 50 Umas, 50 Generals and 150 Lieutenants, with 50 each of Elf Tanks, Tiefling Debuffers and Aasimar Medics. Exactly 22 live identities leave and 22 join. Treat each ranked group as casting data. The approved Story register supplies the relationships, branch choices, and when the game should evaluate them.
- Keep open recruitment across five systems after First Watch, independent Act I arcs, 25 fixed duos, 25 local bases and cutters, and five eligible routes into each system's capital. The proposal keeps 43 returning Umas' homes and 18 complete duos. Use the final Story placements to settle the seven open seats.
- Act III requires all five capital settlements and the launching duo's individual gates. Each cutter has two Umas, two cleared Generals and six returned lieutenants, two in each category. Ground deploys all ten. Act IV uses the five court outcomes and the established Seraine ending canon. Both Lark paths and post-ending play belong to the release.
- Open the ranked campaign at the existing `/campaign` entry. Start fresh for new installs. A pre-rework save must load through a one-time continuity pass. Use Story's exact `oldToNew` pairs where actor, gate and outcome semantics carry over, with a separate reviewed disposition for the other records. Preserve the selected release and unmodified save snapshot for rollback.
- The owner’s art session supplies approval and publication receipts. Engineering reconciles exact game destinations, presents available assets, and verifies the existing fixed combat appearances.

Private engineering inputs are under `content/roster-rework-2026-11-28/` in the game checkout. `roster-crosswalk.json` pins the Ranker and live comparison data. `retired-cast.tsv` lists the 22 removals. `dependency-audit.json` identifies 645 chapters, 3,832 scenes, 241 quest rows, 21 relationship profiles, 49 cutter visits, and other records with direct removed-ID references. Use that audit as the initial checklist and trace reassigned participants, aliases and name mentions separately. Keep original franchise content and named evidence in private content.

## Release verification

The selected release is `ranked-17aff12627a0-41ef6b1629ee`. The normal deployment from [PR 115](https://github.com/luismlorenzana/uma-cyberpunk/pull/115) served build `8b8624d1e140` before campaign selection. The [deployment](https://github.com/luismlorenzana/uma-cyberpunk/actions/runs/46568815012) passed its tests, build, API and hosted web checks.

| Packet | Delivered |
| --- | --- |
| CY131 | Pinned the approved Story and selected the ranked book in the four-act save scope. A pre-rework save loads through the one-time continuity pass. |
| CY132 | Cross-checked the 250 active identities and cleared the 22 departures from eligible crew, relationships, story cast and art bindings. |
| CY133 | Played every solo Act I route from the shared opening through custody. |
| CY134 | Verified the 50 General rehabilitation routes and all 150 Lieutenant returns in the campaign. A successful Talk is required for the returns that depend on agreement. |
| CY135 | Confirmed the 25 capital entry variants, five completed capitals and 25 base projects. |
| CY136 | Bound 100 companion profiles and verified relationship milestones, consent, deferral and the personal reunion required for the True Ending. |
| CY137 | Ran 125 nights of station visits across 250 residents. The cutters have 150 shared nights and 150 friendship check-ins. WebKit played a shared night in each system, including a deferral and a reload. |
| CY138 | Settled ground tactics through all four acts and verified a ten-person board with its approved sprite assets. |
| CY139 | Completed all 25 voyages, verified interleaving two different cutters, and returned a low-stock cutter after a tow, repairs and resupply. |
| CY140 | Verified both Lark crossings, the True Ending and renewed access to the postgame. The 25 repair surveys and their operations retain separate quest IDs. |
| CY141 | Bound the approved outfits and fixed sprites for the active roster. The timed cutter cuts and portrait restores passed at both landscape sizes. |
| CY142 | Ran the full campaign and economy checks on the selected pack. The largest serialized save measured 231,126 bytes. The final progression save measured 218,585 bytes. |
| CY143 | Verified the selected manifest and representative art bytes after the automatic deployment. Physical iPhone review is tracked in [CY91](tasks/CY91.md). |

The private release receipt is under `content/roster-rework-2026-11-28/implementation/`. It records the Story pin, manifest digest, art payloads, migration checks and browser results. It also records the previous release for rollback.

## Relationship to existing packets

| Existing work | Treatment for the ranked revision |
| --- | --- |
| CY83–CY90 and CY97 | Keep the working four-act architecture and historical receipts. CY133–CY140 replace the cast-dependent requirements wherever the roster or Story contract changes. |
| CY96 | Reuse intake, immutable content staging and verification. CY131 adds the ranked manifest contract and CY143 records the new release. |
| CY99–CY106 and CY116–CY126 | Keep the shipped features and actual station, calendar, navigation and economy behavior. Use the ranked registry and new relationship bindings for their actor-facing logic. |
| CY107–CY114 | Keep the existing publishing lane, timed splash player and portrait contracts. Recheck destinations affected by cast or Story through CY141. |
| CY91, CY125 and CY129 | Reuse mobile acceptance, resource and combat baselines. CY142–CY143 own repeat evidence for the new revision and report physical-device status explicitly. |
