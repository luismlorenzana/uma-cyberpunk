# Uma Games three-pillar rollout

This plan turns the [implementation ledger](three-game-ledger.md) into three independent game deliveries. Start with the campaign release boundary in each game. The campaign must be able to prove which book and rules are in play, reopen saved work against them, and adopt a compatible successor at an understood boundary. The menu, relationship, and publishing work can then build on a stable interface.

## What starts first

| Game | Architecture session | Game systems session | Content and release session |
|---|---|---|---|
| **Uma Farm · Lanternwell** | [LW1 · Release and profile boundary](https://github.com/luismlorenzana/uma-farm/blob/main/docs/handoff/tasks/lanternwell-release-boundary.md) | [LW2 · Home and Road loop](https://github.com/luismlorenzana/uma-farm/blob/main/docs/handoff/tasks/lanternwell-home-road-loop.md) | [LW3 · Authored cutover](https://github.com/luismlorenzana/uma-farm/blob/main/docs/handoff/tasks/lanternwell-authored-cutover.md) |
| **Uma Cyberpunk · Campaign Edition** | [GH8A · Edition and save continuity](https://github.com/luismlorenzana/uma-cyberpunk/blob/main/docs/handoff/tasks/edition-release-and-save-boundary.md) | [GH8B · Calendar and readiness](https://github.com/luismlorenzana/uma-cyberpunk/blob/main/docs/handoff/tasks/edition-calendar-and-readiness.md) | [GH8C · Content and art cutover](https://github.com/luismlorenzana/uma-cyberpunk/blob/main/docs/handoff/tasks/edition-content-and-art-cutover.md) |
| **Uma Quest · Elarion** | [Q95 · Versioned campaign runtime](https://github.com/luismlorenzana/uma-quest/blob/main/docs/tasks/Q95-elarion-versioned-campaign.md) | [Q96 · Sister pair and calendar](https://github.com/luismlorenzana/uma-quest/blob/main/docs/tasks/Q96-elarion-sister-pair-and-calendar.md) | [Q97 · Authored cutover](https://github.com/luismlorenzana/uma-quest/blob/main/docs/tasks/Q97-elarion-authored-cutover.md) |

**Prioritize the Quest architecture work first if engineering capacity is shared.** Elarion’s current campaign definitions are compiled into the game. The next authored district would otherwise extend a fixture shape that lacks versioned loading and release selection. Farm is next in architectural risk because its current journal scope derives from a catalog digest. Cyberpunk can start alongside them with a narrower continuity pass on its existing hosted archive, cloud save slot, and Operations split.

Launch one architecture session per game now. The second and third sessions can start their independent preparation at the same time. Their changes to production runtime or content selection depend on the architecture packet’s published interface. Every game has its own readiness and rollout date.

[Farm session prompts](https://github.com/luismlorenzana/uma-farm/blob/main/docs/rollout-session-prompts.md) · [Cyberpunk session prompts](https://github.com/luismlorenzana/uma-cyberpunk/blob/main/docs/rollout-session-prompts.md) · [Quest session prompts](https://github.com/luismlorenzana/uma-quest/blob/main/docs/rollout-session-prompts.md)

## Delivery gates

| Gate | What the three game teams deliver | Evidence |
|---|---|---|
| **1 · Release and resume** | Define the game’s stable edition/profile identity, immutable content release identity, and a compatibility decision. Keep legacy reads working. Prove a fixture candidate can open, save, resume, switch at a legal boundary and recover via the prior archive. | Record the game commit, fixture catalog/pin, valid and invalid cutover cases, stale-write and duplicate-result checks, and the interface handed to the other two sessions. |
| **2 · Play the two halves** | Connect each game’s normal menu paths to social scheduling and adventure. Keep relationship timing, operational progression, and battle input capture explicit. Add the game’s own meter, eligibility, and result handling. | Record the starting date and reservation, play against qualifying and nonqualifying deployment inputs, retry and reopen, then compare clock and receipt checkpoints. Run the game’s automated checks with invented fixtures. |
| **3 · Accept and stage the book** | Import the accepted Story dependency group and matched Art. Build an immutable candidate with admitted bindings, valid fallbacks, and a verified prior release. Run the game’s normal content readback. | The Story acceptance receipt, Ranker pin, game commit, actual source roots, asset and content digests, candidate and prior pointers, compatibility result, and unresolved items accompany the release. |
| **4 · Promote independently** | Each game uses its existing release tooling and owner-authorized delivery. Activate only its reviewed candidate. Preserve the opening path for the previous profile, archive, or edition as specified by that game. | Verify the hosted build ID, selected content receipt, one fresh-profile entry and one retained-profile path. Exercise a rollback in automated checks or a candidate lane before changing the selected release. |

The common contract is about outcomes players can rely on. Each game has its own reducer, combat tuning, resource meanings, save scope, story grammar, and presentation. Use tests and readbacks in the existing checked workflows. Use the installed app for owner-facing acceptance.

## Order within each game

- **Farm** keeps Valley and Lanternwell as separate playable editions. LW1 protects the existing Lanternwell rehearsal journal and makes an accepted authoring release selectable alongside it. LW2 binds Home actions, dates and Spark to the available Road and Hollow graph and keeps farm resources useful. LW3 stages the W131/NB2 delivery in complete playable dependency groups, with approved city and character bindings and a retained rehearsal entry.
- **Cyberpunk** keeps the shipped GH6/GH7 Campaign Edition as its compatibility baseline. GH8A admits the UC43 handback through the book’s declared multi-root input and protects in-flight archive pins and saved crew slots. GH8B fits Morale and weekly dates into the existing Calendar, Crew Book and Operations without inventing a third clock. GH8C verifies the whole scoped rebinding before selecting the new archive.
- **Quest** keeps Concord accessible and uses Flintmere as the Elarion regression reference. Q95 moves the new campaign’s graph and presentation inputs behind a versioned pack/runtime boundary. Q96 proves the independent sister districts, their shared chapter, Crownwheel and Vow. Q97 imports the accepted QS1 closure and binds the first authored locations and art into the real Elarion reader.

## What crosses the repo boundary

Story owns the accepted book and its release receipt. Open each game’s ignored `content/story-authoring/CANON.md` and the neighboring `BOOK.json` to locate it. Ranker owns cross-game roster identity. Platform owns shared packages and the future account-level Prism contract. An individual game can implement and test its local milestone receipts before Platform and Canon settle how an account combines them.

Every packet returns the same short handoff fields. Record the packet, implementation commit, input and output contracts, versions, ownership, acceptance tests and receipts, and any item awaiting an external dependency. Update all three copies of this coordination page together when the rollout gates change. The per-game packets remain the executable work queues.
