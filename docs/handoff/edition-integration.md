# Campaign Edition integration

December 13, 2026

The working edition combines the Prologue and Act I rollout with Homestretch housing, the accepted NE3-R book, and the later campaign systems. The ranked campaign retains its current entry, private content pointer and save slot. Edition content, images, test saves and screenshots stay in private storage.

## Integrated campaign

| Area | Available in the edition | Still needed for release |
| --- | --- | --- |
| Story route | 1,120 accepted chapters through Lark. Five capitals, 25 cutter expeditions, 25 homecomings, the capital nodes, Concord, Hush and Lark all use the edition chapter gates and outcome receipts. | Pin accepted NE4. Integrate the separate two-Uma visit register and any new Story requirements on consent and follow-up. |
| Relationships | Personal bond dialogue records rapport. Ranks, Night, short check-ins, one long visit, booking, deferral and the Calendar use the station watch. Long visits only surface for loaded chapters. | Verify the 250 authored nights and 50 five-person evenings and their timing. The number and identities of two-Uma visits come from the approved separate register. |
| Station and fleet | Two Habitats, housing for all 250, reactor power, duties, ration forecasts, life support, fabrication, the shipyard, Cargo transfers, home-system navigation, one shared cutter and 25 sister cutters. | Finish distinct ports, interior/location presentation, optional regional locations and independent voyage/repair depth. Balance the real device experience with the full approved content. |
| Ship combat | Four assignable bridge jobs and all 14 bridge phases, including Intercept, Strike and the emitter objectives. One paid run resumes and retries on its frozen input. Berth relief is scoped to the requested departure. A shared approach unlocks its full set of consumers once. | Bind the approved hails, station or combat cues and aftermaths. Finish longer-term bridge advancement and additional presentation with the exact approved handbacks. |
| Ground combat | 150 five-seat Act I missions and 62 ten-seat later missions, authored terrain, protected Collar objectives, reclassing, legal starter fittings, effective stats, first-clear XP and an objective kit when a board requires a Deck. Fittings remain frozen on an active board. | Finish optional gear acquisition and tuning, fixed edition sprite and effect coverage, hands-on density and input review. |
| Installed app | Optional Campaign Edition route in the installed shell, separately authenticated content, save revision checks, device/online conflict choice and a verified-content cache. The private preview route uses the same campaign game screens. | Validate authenticated backup and release selection in the installed app, then complete the full hosted and physical iPhone gate. |
| Art | The edition packer can bind verified approved roster album PNGs by stable edition seat and outfit. Matching looks render in crew cards or scene portraits. | The Art lane still needs a Platform-published edition coverage receipt, remaining roster/enemy coverage, approved cue placements, reusable backgrounds and the fixed sprite handback. |

## Reproduction and evidence

Use the accepted snapshot and keep the edition files in their own output directory. Run `pnpm campaign:edition check`, `pack` and `select` with the source and output arguments. Optionally pass `--approved-looks` on check and pack against the approved local roster manifest. The packer checks the approval digest, PNG signature and native dimensions, and only accepts unambiguous identities and looks. It records its source digest and exact immutable file pins. A source review selection does not publish to Platform.

- Story-only candidate `ne3-123bd94e5a56-9e9150d8`, Story pin `123bd94e5a56754e2902ef54b5ab0d9ab2c5e6e5b53764bee695ca216eb38bdf`. The 29 checked pages include 212 scenario definitions and 14 sorties with 33 chapter placements.
- All 212 ground boards passed a winning legal reducer replay. All ten late protected rescues opened their latch with no civilian damage. All 14 sorties passed the actual command reducer and game settlement in the campaign sequence.
- The standard and depleted-supply progression runs started from an empty edition save, resolved 1,120 chapters, earned all 212 ground wins and 14 clearance receipts, returned all 25 pairs, filled 250 cabins and reached Lark. Each stranded-cutters run requested only its exact shortfall. These are automated runs of the same chapter, command and tactics rules that the app calls.
- At 667 × 375, a landscape touch browser opened a capital from Operations on a seeded prior Act I save. A depleted cutter requested exact berth support, lost, retried without a second charge and resumed the moved bridge state after reload. The ground stage displayed ten allies and consumed a legal persisted replay to open the aftermath and capital settlement. At 844 × 390, locked Finale entries showed their prerequisites. A device playthrough is still open.
- Private evidence lives under the ignored edition review directory. The application will remain at the current default until the release checklist in the [full roadmap](../design/edition-implementation-roadmap.md) is complete.

## Configuration for the later installed review

The edition route is available for an ordinary production build when `VITE_CYBER_INSTALLED_EDITION=1` and the existing Firebase owner sign-in is configured. Account then links to Campaign Edition. Each authenticated device save has an owner-scoped key and backs up through the separate `/api/campaign/edition/save` route. Set `CYBER_EDITION_SAVE_ENABLED=1` on the API for a planned installed review. The same compare-and-set protocol uses a dedicated `editionSaves` collection or separate local file.

`CYBER_EDITION_PACK_DIR` serves the local candidate. A later private hosted candidate can use `CYBER_EDITION_PACK_BUCKET` and optional `CYBER_EDITION_PACK_PREFIX`. The reader checks page and image hashes and a paused chapter requests its exact archive. An offline launch uses the last verified pointer for that owner and only the pages already cached and verified. Prove that behavior on the installed device before switching the default.
