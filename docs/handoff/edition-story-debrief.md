# Campaign Edition · Story handback from Game

December 13, 2026 · [Game PR #127](https://github.com/luismlorenzana/uma-cyberpunk/pull/127)

## What Game has integrated

The accepted NE3-R spine covers 1,120 chapters from the Prologue through Lark. It runs with all 250 Umas in 50 parties, 25 sister boardings, five capital operations, 25 cutter expeditions and their homecomings, 212 ground boards, and 14 separate bridge phases. The accepted archive remains the comparator for NE4. The game importer reports the current canonical Story pin and the bridge-only pin. For NE3-R both are `123bd94e5a56754e2902ef54b5ab0d9ab2c5e6e5b53764bee695ca216eb38bdf`.

Game ran the full route from empty saves on stock, depleted and upgraded paths. All three reached Lark. At last intake the active Story tree still had 1,120 chapters, zero personal nights and zero party evenings. The decision log calls NE4 ready for writing. No delivery or acceptance entry exists yet for NE4, the optional two-Uma scenes, or the bridge dialogue manifest.

## Delivery 1 · NE4 Quarters

Use the private edition packet `packets/NE4.md`, the accepted bond chapters and the frozen `registers/plan.json`. Return 250 personal Night Visit chapters and 50 five-Uma Shared Evening chapters, in the private `stories/chapters/` tree using the IDs already in the plan. The combined base book should contain 1,420 chapters. Keep the earlier 1,120 byte-for-byte against the accepted NE3 snapshot. Use the actual party seats from the register. There are no returning lieutenant or General quarters profiles in this edition.

- **Personal nights.** One Uma and the Captain. Continue her bond from NE3-R and give her own present yes on a romantic branch. Supply a satisfying friendship branch and room for a genuine refusal. The game offers Accept or Defer before loading the first scene. In-scene consent has a different job. Complete the evening only after its scenes finish, including the morning if the story describes one.
- **Party evenings.** All five members of the registered party and the Captain. Give all five voices as required in E14. A personal night chapter may be completed as friendship and counts toward opening the party evening. Avoid requiring a romance branch for attendance. Any authored optional intimacy follows the participant's own consent.
- **Game availability.** A personal visit follows the resident's accepted bond at Rank 1, with a berth and presence aboard. A party evening follows the five registered nights. The campaign uses Duty, Free and Night, with two short contacts or one long appointment per Night. Deferring before the visit spends no Night time. Short check-ins give +5 rapport. The relationship ranks use 0, 30, 60, 100 and 150 rapport.
- **If the story needs a lasting branch outcome.** Use clearly named, seat-scoped Story flags and state the branch and the exact choice that issues each flag. Chapter completion records that the visit took place. It is shared by friendship and romance, so downstream scenes that require intimacy must check an explicit Story flag. Flag any need for a persistent romance status or a different follow-up in the handback, with its chapter ID and intended effect.
- **Hand back.** The accepted review and delivery entry in `newEdition`, source location and checker receipts, exact revision and chapter hashes, plus a short list of any game-side compatibility issues. Supply a small coverage trace for romantic acceptance, friendship, deferral or refusal, and a five-person evening. List the exact chapter, scene, step and expression or cut labels for any art cues. Art approvals can follow their own handback.

Run the NE4 E14 checks and the whole-edition frozen comparison from the private packet. The game will add availability, Night budget, save/reload, and physical-device checks once the actual chapters land.

## Delivery 2 · Optional two-Uma visits

Start from the owner's reviewed Ranker pair decisions. Return only approved pairs in their own private UTF-8 register and provide each pair's chapter. This is separate from the 50 party evenings.

- The register has `schemaVersion: 1`, `approval.status: "accepted"`, and `pairs[]` containing `id`, `chapter`, `chapterSha256`, `members: [seatA, seatB]`, and `consentFlags: [yesA, yesB]`.
- Each short chapter uses an unused `ne-` ID and requires precisely its two individual night chapter IDs. Include the Captain and the pair as speakers. Each participant grants her own yes in a different choice, with unique `ne-duet-…` flags. Flag emission is inside her authored positive choice, with no default yes. Include a dignified choice or answer for declining. Give the holding, hide and restoration cues for any optional artwork by exact step.
- Runtime starts the optional long visit only when both nights are complete, both residents have berths, both are present and both are Rank 2. A refusal uses the reserved appointment, leaves the duet incomplete, and allows it to be booked again. The next attempt makes two fresh consent decisions. If a source pairing should be explicitly excluded by the owner, list it privately in the disposition.
- Return the accepted pair count, the register with per-file SHA-256, and examples of both yeses, one refusal, and missing prerequisites. The roster has no automatic pairing rule.

## Delivery 3 · Bridge dialogue

Use the [bridge Story packet](tasks/GH3-ship-combat-story.md) and the [game sortie register](../design/edition-ship-sorties.json). The private anchor export supplied alongside this brief gives all 14 sortie IDs, all 33 chapter consumers, exact chapter SHA-256 values, and the required step for each. The bridge Story pin covers the existing Prologue to Lark and stays compatible when later Quarters chapters and optional duet content are added. Keep the anchors on the accepted spine.

- Return one UTF-8 manifest with `schemaVersion: 1`, `storyRevision` set to the bridge pin, `approval.status: "accepted"`, and exactly one row for each sortie. Preserve each row's `sortie`, `placement` and `consumers[]` from the anchor export.
- Each row has `cues[]` with stable unique `id`, `phase` and `lines[]`. `start` and `won` are required. `lost`, `retry`, `withdraw` and `emitter-disabled` are supported. Each line includes `text` and a standalone `fallback`. Choose either a registered `speaker` ID or a crew `station` from `pilot`, `shields`, `gunnery`, `engineering`. The game resolves the actual frozen officers and uses fallback for absent actors. Use text up to 420 characters per line. Author a short start and consequence for each real outcome.
- Keep civilian consequences, the emitter going offline, an enemy withdrawing, and a sortie victory distinct. Capital liberation and the finale ending continue to come from the registered ground and chapter outcomes. A failed sortie or withdrawal grants no clearance.
- Return the accepted cue register and its SHA-256. Any additional art uses a separate approved placement with the same sortie and event. Keep character names, Story text and raw images in the private source.

## What happens in Game after delivery

Game reimports each accepted handback independently and verifies the exact source, actors, and all 14 bridge insertions before selecting a new edition release. Relationship verification covers rank, berth, watch, absence, friendship, consent, rescheduling and a save reopening mid-scene. Mobile verification includes the actual installed app and its separate authenticated edition save. The ranked campaign keeps its own entry, content and saves.

## December 14, 2026 · GH5 final Story intake

Story accepted NE-FINAL on December 14. The candidate `nefinal-9506aba5547e-d3faf2e8-46fe992c-art2bee8e85` imports 1,911 chapters with no placeholders. Its 791 added chapters are 250 personal nights, 50 party evenings and 491 two-Uma visits. The 14 sorties have 78 authored cues. The original 1,120 chapter files use their existing pins.

- Canonical Story SHA-256 `9506aba5547e1bd87eab4538d0f0a4003becf8ab01e31d6e75af9702b7951fe1`.
- Bridge Story SHA-256 `123bd94e5a56754e2902ef54b5ab0d9ab2c5e6e5b53764bee695ca216eb38bdf`.
- Accepted two-Uma register SHA-256 `d3faf2e8d453f04c91684a13860e54a73ff999c2d16bb0783af569e3c8de8b46`.
- Accepted bridge register SHA-256 `46fe992c8198e719a06158ca9bff77c44b06b5284028a2ceb40cfbd2c851f94b`.
- Ground scenario pin and the edition save scope carry over from the installed book.

Personal nights save one outcome from the actual Story turn. All three outcomes count toward the five-person party evening. The Calendar can reopen a paused visit, including its saved dialogue line and earlier choices, and can rebook a missed appointment. Two-Uma visits keep the existing shared watch, separate agreement, presence, rank, and berth rules.

The Art shipment binds 500 approved wardrobe files for 108 roster portraits, plus five matching neutral dialogue portraits and 37 approved expressions. Story supplies expression tags and art insertion cues for the new scenes. Further Art handbacks need their own approvals and matching placement files. The four-act ranked campaign and its save remain separate from Campaign Edition.

## December 17, 2026 · GH6 Phase A

Game built the re-cut against Ranker party revision **575** and canon revision **1664**. The selected local fixture is `gh6-575-1664-frame-20261217`. The hosted Campaign Edition still uses `nefinal-9506aba5547e-d3faf2e8-46fe992c-art2bee8e85`. Story's acceptance status still identifies RC1 as in progress.

| Area | Phase A result |
| --- | --- |
| Roster | 200 playable seats across 40 parties, five systems, four waves and 20 sister pairs. Eight parties use all-string casting. Chapter lookup uses the party's own numeric outfit, then its sister's, then the first numeric outfit in the system. |
| Operations | 172 ground scenarios compile. Capitals and Queen nodes field eight local Leaders. Sister-pair expeditions and the finale use ten. The catalog stages 75 active enemy slots and excludes 15 reserve slots. |
| Relationships | 200 personal nights and 40 party evenings. Completed visits count toward their party evening. The fixture checked authored eligibility and the ability to decline. The frozen duet register yields 410 visits and 70 exclusions, with 257 retained and 153 new visit placements. |
| Bridge | 14 sorties, 78 test cues, 28 chapter consumers. The game anchor template matches Story's sortie, placement, chapter, scene and step for all 28. Chapter hashes and the bridge pin await Story's final re-pin. |
| Saves | The re-cut starts fresh in `cyber.edition.v1.575.1664.authored`. Backup requests use the same revision scope. The GH5 backup remains readable; the fixture uses its own development key. |

The game assigned one starting seat to each of the five classes in every party. Authored tastes take precedence; deterministic defaults cover remaining seats. The re-cut uses the existing on-screen placeholders where outfit or portrait art is unavailable. This pass adds no new art to the release.

### Pins and verification

- **Archived GH5.** Re-imported 1,911 authored chapters, 212 ground scenarios and all 14 bridge sorties. Story SHA-256 `9506aba5547e1bd87eab4538d0f0a4003becf8ab01e31d6e75af9702b7951fe1` and bridge Story SHA-256 `123bd94e5a56754e2902ef54b5ab0d9ab2c5e6e5b53764bee695ca216eb38bdf` match the prior receipt.
- **Frozen input SHA-256.** Parties `9824ee80aed1b603174001a494e8811f6ab649c440f77516bf9023cd35ab07ac`, plan `11a8a0b83b12e44520f935c284d9ff76bdb36dd6b0e96019d346a8e52719514c`, duets `b1f2ce74f703d91cf7d83d8c2d32049bb3d46c2bf161fa76c48a9121f9e3a084` and enemies `aeb8976d81dd798a8137f42bbb32cd7dd412efb640c4692479d27d0fbb7442bd`.
- **GH6 local fixture.** Story-shaped fixture SHA-256 `be4bc57d980e1e3fd366a79bcf97d90b41befcbfb0bad2c002884937af9a44b9`, bridge fixture SHA-256 `7112de8a396ba3fae0ffd2e816a14400e2779bea00fa44c175bd0eb8b9845b47`, scenario SHA-256 `0448940db94ab48e13f9c725dfdb5a05a31d9c0672d17194688e32e18538c707`. The 1,550 fixture chapters packed in 40 pages and the build opened the selected local release.
- **Actual re-cut Story.** The regenerated draft bridge pin is `bcbb4976e6139b00d1cc3f8be7c8914da52a1193b0ad8a9978368b9c47104467` from the Phase A snapshot. Final approval and receipt comparison belong to Phase B. There were no accepted re-cut NE4 or NE5 receipts at this check.
- **Browser.** Chrome at 667 × 375 and 844 × 390 with touch enabled. Checked all five system menus and 40 party entries, completed an outfit-less party's Home branch, and verified deferral, visit outcomes and eligibility and reload. The browser used fixture content. Installed iPhone acceptance belongs to Phase B.
- **Automated.** Workspace lint and tests passed. Focused checks covered an eight-seat capital board, retained ten-seat expedition rules, authored eligibility enforcement and separate owner backup slots.

### Draft Story issues

The first import stopped at the reunion line below. A separate read-only parse identified these six chapter errors in the snapshot. Story owns the text changes.

| Chapter | Step | Finding |
| --- | --- | --- |
| `ne-p01-reunion` | `scenes[1].steps[4].line.text` | Line exceeds the 160-character parser limit. |
| Party 1 night scene, group-4 | `scenes[0].steps[2].captain[0].tone` | Captain tone outside the supported set. |
| Party 1 night scene, group-3 | `scenes[0].steps[2].captain[0].tone` | Captain tone outside the supported set. |
| Party 1 bond scene, group-4 | `scenes[0].steps[1].captain[0].tone` | Captain tone outside the supported set. |
| `ne-p01-ship` | `scenes[3].steps[1].captain[0].tone` | Captain tone outside the supported set. |
| Party 1 bond scene, group-3 | `scenes[0].steps[2].captain[0].tone` | Captain tone outside the supported set. |

Phase B begins when `newEdition.status` starts with `Re-cut ACCEPTED`. Check the 1,140 base chapter files, 200 nights, 40 evenings, 410 visits, 14 sorties and every delivery hash against Story's NE4 and NE5 receipts. Then pack and select the hosted release through the checked edition workflow and verify the fresh save and recorded visit outcomes in the installed game.

## December 17, 2026 · GH7 RL1 scaffold verification

The local release is `gh7-rl1-scaffold-fixture-20261217`. It uses the 40-party, 200-seat register at Ranker revision 575 and canon revision 1664. Story's handoff still identifies RC1 as in progress. The accepted RL1 register, RL1 delivery traces, and refreshed NE4 receipt are pending. The hosted edition still serves GH5, release `nefinal-9506aba5547e-d3faf2e8-46fe992c-art2bee8e85`.

Game rebuilt the old relationship fixture on all 980 scaffold activity IDs. It compared the seat, eligibility, exact speaker and cast, numeric lead fallback, milestone kind and floor, chapter prerequisites, and approved duet coverage against the frozen registers. Forty parties and 168 string speakers resolved. The fixture includes 200 portable and 200 contextual talks, 200 Deep Trust milestones, 190 Romance milestones and 190 True Love milestones. It exercises 50 contextual talks per trigger type, including campaign chapters. The baseline passed with 1,140 chapters, 200 personal nights, 40 party evenings, 410 visits and 14 sorties. The fixture binds 198 stays and deliberately excludes two.

### Pins

| Input or output | SHA-256 or disposition |
| --- | --- |
| Story's frozen RL1 scaffold | `a57e8ebf0bee919bedd3b0904daae843aa18e619e5bcf3cdf16f9578b039d1b6` |
| Story's frozen parties and plan | Match the GH6 receipt above, byte for byte. |
| Fixture base Story | `98e34d49da734a202f79e73c17cb63bbf6e1f5ff3e98717567a396f2c98b53dc` |
| Fixture bridge Story | `7112de8a396ba3fae0ffd2e816a14400e2779bea00fa44c175bd0eb8b9845b47`. Matches the earlier fixture after adding mornings. |
| Fixture relationship register | `ae4ac58a5d8c7c75a7b94b52d7cf812c0761c6abedb4d7ffeefe022031d62602` |
| Accepted Story receipt comparison | Pending `kit/handback/rl1.json` and the refreshed `kit/handback/ne4.json`. The fixture pins above identify local test content. |

### Verification

- Chapter-triggered contextual talks now take precedence after their prerequisite, with the portable talk available before it. A decline or defer frees the milestone's reserved social action that watch and leaves consent unset.
- In touch-enabled Chrome at 667 × 375 and 844 × 390, the eight trace families passed on the local scaffold fixture. Played contextual and portable talks, an authored Deep Trust milestone, a declined Romance milestone followed by later acceptance, True Love after a night, a completed stay and morning, a declined night with no rest, a party evening, and a duet with two separate agreements. Verified pause and reload, read-only memory replay, an eight-Leader bridge win followed by ground deployment, and separate rest consumption. Operations did not advance the Captain's calendar.
- Automated preparation and replay covered all 172 ground boards at five, eight and ten seats and all 14 bridge sorties. A fixture save with 1,870 memory receipts fit the existing backup limit. Workspace lint and the sequential CI test suite passed.
- The importer now requires the current relationship pin for personal-night and supplemental scene art when the relationship register is included. Existing Story and relationship pins both have to match. The hosted presentation will be re-pinned after Story approval.

### Story issues

- `ne-p32-uma-home`, `scenes[1].steps[1].choice`. The current RC1 draft puts its Home choice in the final scene. The game expects the choice before a separate closing scene. The source parser now returns zero schema errors. The full base import still stops at this chapter.
- NE4 receipt tooling can report a different portrait hold endpoint when a heart branch gains a morning. Its `art.holds[].hide` is calculated from the last step of the branch. In the fixture, `ne-night-p01-uma` moves the reported endpoint from `steps[1].captain[0].then[1]` to `steps[1].captain[0].then[2]` even though the original cue index remains present. At accepted handback, compare any such rows with the carried presentation and retain the approved cues. The final RL1 issue list and exact authored traces await delivery.

On `Relationships ACCEPTED`, compare the accepted register SHA-256 and importer summary with the RL1 receipt, all 200 night file hashes with the refreshed NE4 receipt, and the changed-night hashes with the accepted re-cut snapshot. Re-pin carried presentation locally, then use the normal checked release workflow and verify the accepted traces on the installed path.
