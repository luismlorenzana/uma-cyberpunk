# Uma Games three-pillar rollout

This plan turns the [implementation ledger](three-game-ledger.md) into three independent game deliveries. Start with the campaign release boundary in each game. The campaign must be able to prove which book and rules are in play, reopen saved work against them, and adopt a compatible successor at an understood boundary. The menu, relationship, and publishing work can then build on a stable interface.

## Current delivery order

The immediate full release is [two complete parties and ten heroine paths per game](three-game-ledger.md#current-canon-and-two-party-release). Current signed content and the broader 200-heroine rollout continue to be tracked there. Use the same player acceptance gates in all three games and promote each native successor through its protected workflow.

1. **Quest first.** Verify the adopted deferred courtship on the exact Tuskbridge and Ribbonlock candidate. Close the Story cadence and tier scope and verify Standard Art independently. Promote only after native save and installed proofs pass.
2. **Farm in parallel.** Complete the Scarlet Constellation ending receipts and exact scoped daily Calendar checks. Verify both Home arcs and reconcile the remaining shared Road closure and Silverbank dependencies.
3. **Cyberpunk in parallel.** Prove the new same-day shore route with the exact signed date scope and linked Night slot. Close the nine outstanding ending receipts and validate the installed successor before selecting it.

For each delivered game, update the shared ledger from actual protected deployment and signed Story and Art evidence. Keep current production claims distinct from draft or candidate replay. Carry the same ledger and rollout bytes into each repository.

The earlier architecture waves below remain as release history and compatibility references.

## Architecture handoffs and open packets

| Game | Architecture handoff | Game systems packet | Content and release packet |
|---|---|---|---|
| **Uma Farm · Lanternwell** | [LW1 · Release and checkpoint recovery](https://github.com/luismlorenzana/uma-farm/blob/main/docs/technical/lanternwell-release-contract.md) | [LW2 · Home and Road contract](https://github.com/luismlorenzana/uma-farm/blob/main/docs/technical/lanternwell-release-contract.md#installed-acceptance-route) | [LW3 · Authored cutover](https://github.com/luismlorenzana/uma-farm/blob/main/docs/handoff/tasks/lanternwell-authored-cutover.md) |
| **Uma Cyberpunk · Campaign Edition** | [GH8A · Edition and save continuity](https://github.com/luismlorenzana/uma-cyberpunk/blob/main/docs/technical/edition-release-boundary.md) | [GH8B · Calendar and readiness](https://github.com/luismlorenzana/uma-cyberpunk/blob/main/docs/technical/edition-calendar-morale.md) | [GH8C · Content and art cutover](https://github.com/luismlorenzana/uma-cyberpunk/blob/main/docs/handoff/archive/edition-content-and-art-cutover.md) |
| **Uma Quest · Elarion** | [Q95 · Versioned campaign and append-only updates](https://github.com/luismlorenzana/uma-quest/blob/main/docs/technical/elarion-release.md) | [Q96 · Sister pair and calendar](https://github.com/luismlorenzana/uma-quest/blob/main/docs/technical/elarion-sisters.md) | [Q97 · Authored cutover](https://github.com/luismlorenzana/uma-quest/blob/main/docs/tasks/Q97-elarion-authored-cutover.md) |

The architecture handoffs cover three save scenarios needed for the next releases.

| Game | Save and release behavior |
|---|---|
| Farm | An idle compatible update archives the current journal. **Resume checkpoint** opens the archived release in a separate Lanternwell profile. |
| Cyberpunk | An unmarked save resolves to the verified root of its archive chain. An eligible profile can follow each verified successor after cloud reconciliation and a local safety backup. |
| Quest | An idle save can adopt a successor that declares its release and appends stable chapters. A completed expedition reopens on its new itinerary and the prior checkpoint remains playable. |

Game systems and accepted-content work can now use those contracts. Each game ships against its own readiness and rollout date.

[Farm session prompts](https://github.com/luismlorenzana/uma-farm/blob/main/docs/rollout-session-prompts.md) · [Cyberpunk session prompts](https://github.com/luismlorenzana/uma-cyberpunk/blob/main/docs/rollout-session-prompts.md) · [Quest session prompts](https://github.com/luismlorenzana/uma-quest/blob/main/docs/rollout-session-prompts.md)

## Delivery gates

| Gate | What the three game teams deliver | Evidence |
|---|---|---|
| **1 · Release and resume** | Define the game’s stable edition/profile identity, immutable content release identity, and a compatibility decision. Keep legacy reads working. Prove a fixture candidate can open, save, resume, switch at a legal boundary and recover via the prior archive or saved checkpoint. | Record the game commit, fixture catalog/pin, valid and invalid cutover cases, stale-write and duplicate-result checks, and the interface handed to the other two sessions. |
| **2 · Play the two halves** | Connect each game’s normal menu paths to social scheduling and adventure. Keep relationship timing, operational progression, and battle input capture explicit. Add the game’s own meter, eligibility, and result handling. | Record the starting date and reservation, play against qualifying and nonqualifying deployment inputs, retry and reopen, then compare clock and receipt checkpoints. Run the game’s automated checks with invented fixtures. |
| **3 · Accept and stage the book** | Import the accepted Story dependency group and matched Art. Build an immutable candidate with admitted bindings, valid fallbacks, and a verified prior release. Run the game’s normal content readback. | The Story acceptance receipt, Ranker pin, game commit, actual source roots, asset and content digests, candidate and prior pointers, compatibility result, and unresolved items accompany the release. |
| **4 · Promote independently** | Each game uses its existing release tooling and owner-authorized delivery. Activate only its reviewed candidate. Preserve the opening path for the previous profile, archive, or edition as specified by that game. | Verify the hosted build ID, selected content receipt, one fresh-profile entry and one retained-profile path. Exercise a rollback in automated checks or a candidate lane before changing the selected release. |

The common contract is about outcomes players can rely on. Each game has its own reducer, combat tuning, resource meanings, save scope, story grammar, and presentation. Use tests and readbacks in the existing checked workflows. Use the installed app for owner-facing acceptance.

## Order within each game

- **Farm** keeps Valley and Lanternwell as separate playable editions. LW1 protects the rehearsal journal, supports accepted authoring releases, and keeps a playable checkpoint at adoption. LW2 binds Home actions, dates and Spark to the available Road and Hollow graph and keeps farm resources useful. LW3 stages the W131/NB2 delivery in complete playable dependency groups, with approved city and character bindings and a retained rehearsal entry.
- **Cyberpunk** keeps the shipped GH6/GH7 Campaign Edition as its compatibility baseline. GH8A admits the UC43 handback through the book’s declared multi-root input and protects in-flight archive pins and saved crew slots across verified successors. GH8B fits Morale and weekly dates into the existing Calendar, Crew Book and Operations without inventing a third clock. GH8C verifies the whole scoped rebinding before selecting the new archive.
- **Quest** keeps Concord accessible and uses Flintmere as the Elarion regression reference. Q95 supplies the versioned campaign reader and supports compatible append-only chapter releases. Q96 proves the independent sister districts, their shared chapter, Crownwheel and Vow. Q97 imports the accepted QS1 closure and binds the first authored locations and art into the real Elarion reader.

## What crosses the repo boundary

Story owns the accepted book and its release receipt. Open each game’s ignored `content/story-authoring/CANON.md` and the neighboring `BOOK.json` to locate it. Ranker owns cross-game roster identity. Platform owns shared packages and the future account-level Prism contract. An individual game can implement and test its local milestone receipts before Platform and Canon settle how an account combines them.

Every packet returns the same short handoff fields. Record the packet, implementation commit, input and output contracts, versions, ownership, acceptance tests and receipts, and any item awaiting an external dependency. Update all three copies of this coordination page together when the rollout gates change. The per-game packets remain the executable work queues.
