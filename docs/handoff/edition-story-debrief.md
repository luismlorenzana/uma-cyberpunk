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
