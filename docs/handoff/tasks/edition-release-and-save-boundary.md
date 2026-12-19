# GH8A · Campaign Edition release and save continuity

**Start here.** Adapt the shipped 40-party GH6/GH7 Campaign Edition to accept a UC43 successor without losing the ability to reopen its existing book. Use the edition importer, hosted archives, reader and cloud reconciliation already in the repo. [Coordination plan](../../three-game-rollout.md) · [Edition frame](../../technical/edition-frame.md) · [Story debrief](../edition-story-debrief.md)

## Build

- Resolve the input roles declared in the book’s local `BOOK.json`. Campaign Edition currently declares distinct chapter, world and relationship inputs. Use one resolved importer input and report exact source revisions and missing roles. Preserve the compatibility link for existing readers. Validate stable actor, seat, party, sister-party, chapter, board, relationship and bridge references against the admitted release. Bind presentation and supplemental pins to their exact sources.
- Keep edition scope independent of the selected immutable archive. The current scope depends on party/canon revisions and frame/authored mode. Record which existing scope is compatible and what must keep its old scope. Establish compatibility with stable actor/seat and chapter identities, with explicit mappings for any accepted re-key. A changed pin or display label alone has no authority to migrate a profile. Require a safe checkpoint and backup for any supported transition.
- Resume active dialogue, board, bridge sortie or memory replay from its recorded archive. An unavailable prior archive reports recovery with the reference intact. Keep Ranked entry and saves separate, retain the GH6/GH7 selection and prior archive reader, and keep fixture frames out of authored selection.
- Publish a compatibility and consumption handoff to GH8B and GH8C. Include accepted source roles, which imports may bind Story outcomes, where ground and bridge freeze inputs, and selection/rollback preconditions. GH8C owns actual selection.

## Acceptance

- Run with a predecessor fixture and a successor fixture. Exercise a compatible carry, mismatched seats or chapter changes, an offline/missing archive response, a stale device upload, simultaneous play in Ranked and Campaign Edition, and old night and operation replay.
- Start a board and bridge run, change the available release, then resume with the recorded inputs on the prior archive. Verify progress and reservations through the separate clock/payments. Test fixture-select refusal and readback against incorrect hash or prior selection.
- Return the implementation commit, compatibility evidence and the contract GH8B/GH8C can consume. Start on fixtures now. The accepted UC43 receipt is required for a real successor staged by GH8C.

[Edition progress and resume](../../../apps/web/src/edition/progress.ts) · [Edition cloud sync](../../../apps/web/src/edition/sync.ts) · [Hosted archive commands](../../../scripts/story/hosted-edition.ts)
