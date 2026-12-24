# Story handoff for Campaign Edition relationships

Use the 40-party re-cut after its acceptance. The game already imports its 1,140 base chapters, personal nights, party evenings, approved duets, and bridge cues. Keep those IDs. The extra relationship lane supplies contextual conversations, first-clear milestones, and exact instructions for which nights grant combat rest. Existing route completion may make an optional conversation available. The relationship lane cannot gate a required operation or ending.

## Files to return

Place the approval register on the private Story side, next to a `chapters/` folder for new relationship chapters. Game reads it with `--approved-relationships path/to/register.json`. The root contains `schemaVersion: 1`, `approval: { status: "accepted" }`, the exact base `storyRevision` printed by Campaign Edition check, `profiles`, and `rest`. Keep the register and all chapter text private.

| Field | Contract |
| --- | --- |
| `profiles[].seat` | A stable seat ID from Ranker revisions 575 and 1664, including string IDs for the parties without outfit leads. Every one of the 200 seats needs a disposition. |
| `profiles[].activities[]` | A unique `ne-social-` chapter ID, `title`, `kind`, `threshold`, and raw file `sha256`. Kinds are `talk`, `trusted`, `romance` and `true-love`. Up to 24 per seat, with one chapter per milestone kind. |
| Optional activity context | `ports` contains edition world IDs. `watch` is `free` or `night`. Talks can specify `standing` as `crew`, `trusted`, `romance` or `true-love`. Without a context tag an activity is portable. The game prefers a matching contextual talk over a general one when both are available. |
| Milestone `accept` | Must be the chapter ID plus `-accepted`. One optional authored choice branch sets it once. Give the Captain and the crew member an explicit agreement and give the player an actual defer or decline path. Import romance and True Love entries only where the author's eligibility and choice records permit them. |
| Chapter file | Normal Cyberpunk chapter schema with `layer: "scripted"`. Use the registered actor and Captain, normal staging, `choice` or `captain` with nested dialogue, and no battles or other campaign effects. `needs` may point to released campaign chapters such as an optional operation follow-up. Use the authoring contract's numeric lead fallback for all-string parties. |
| `rest[]` | `chapter`, `sha256`, exact affirmative `flag`, `scene`, `step` and `morning: { scene, step }`. The first marker is the existing personal night's reasoned stay outcome. The second is a following morning line, either in that affirmative branch or in a later unbranched beat. Tag only stays that Story intends to grant rest. A friendship stay can qualify. A decline cannot. |

Milestone floors are 60 rapport for romance, 100 for deep trust, and 150 for True Love. A first personal Night Visit still opens at 30 after the bond. True Love needs the confirmed relationship and a completed Night Visit. Early nights, party nights and duet gating continue to use the existing edition rules. Rapport banks without making consent automatic, and a declined milestone can be offered again on a later social day. The Captain’s clock does not advance during Operations.

## Review and delivery

- Give each seat at least a contextual talk or a deliberate portable fallback. Cover trust for each seat and nominate mutually confirmed milestones where eligible. Keep character preferences, voice, presence and mature-persona eligibility in the private review.
- Report approved profile count, activity count by kind, rest cases, deliberate exclusions and blockers with chapter, scene and step.
- Verify each working party path with the existing portrait and background selections. If a scene calls for new art, return the exact outfit, expression and timed cut cues through the existing presentation register. For a personal night or supplemental chapter in a release with relationships, pin that register with its `relationshipRevision` from the Game intake report.
- Keep unapproved material in read-only local Story review. A Game fixture can exercise the importer and real edition screens. Selecting a hosted Story release requires the accepted base re-cut and the separately accepted relationship handback.

Example Game intake command after handback:

```powershell
pnpm campaign:edition check --dir <edition-root> --approved-duets <duet-register> --approved-bridge-cues <bridge-register> --approved-relationships <relationship-register>
```
