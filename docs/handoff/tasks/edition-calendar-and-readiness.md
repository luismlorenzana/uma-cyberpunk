# GH8B · Captain’s Calendar, Operations and Morale

Bring the shipped Campaign Edition social mechanics onto the current date, relationship and readiness contract. Keep the separation already shipped between the Captain’s Calendar and Operations. [Coordination plan](../../three-game-rollout.md) · [GH8A compatibility contract](../../technical/edition-release-boundary.md) · [Relationship design](../../design/edition-relationship-rework.md)

## Build

- Expose actionable dates and visits from the Captain’s Calendar and Crew Book using a single eligibility decision for booking, launch and reopen. Support the authorized route expansion from Story and retain a choice-specific visit receipt. Mirror the recorded invitation outcome on replay.
- Implement Morale as per-Heroine state tied to the local canon and the accepted Story outcome IDs. Document how the existing stay/readiness receipts combine with or transition to the new meter so the same stay cannot produce duplicate effects. The game owns amounts and perk calculations. Story owns the accepted scene outcome.
- Show readiness at ground and bridge preparation and freeze qualified values and deployed seats or assigned stations on commit. Use the frozen snapshot on retry and resume. Apply the agreed spend exactly once at the relevant commit, including the same ground/bridge qualification across reload. Keep operations and logistics advancing on operations watches and preserve the Captain’s distinct schedule.
- Prepare fixtures and calendar/Operations assertions in parallel. Integrate versioned content and transition behavior against GH8A. Coordinate shared edition progress or routing files with the GH8A owner. Leave hosted selection to GH8C.

## Acceptance

- Book a date, start or decline the invitation and check the correct receipt, availability and meter outcome. Reopen the pending visit and its memory trace. Exercise time conflicts and absence using the same displayed eligibility in Calendar and Crew Book.
- Run one ground operation and one bridge sortie with eligible and ineligible crew. Compare the starting bonus and committed spend, receipts across retry or reload, and the Captain’s calendar snapshot. Then advance the social clock and compare operational watches, costs and construction state.
- Return the test evidence, exact remaining Story bindings and a normal-entry verification route for the installed release.

[Relationship integration and proof](../../design/edition-relationship-rework.md#current-story-integration) · [Operations UI](../../../apps/web/src/edition/EditionOperations.tsx)
