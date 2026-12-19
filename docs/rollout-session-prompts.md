# Uma Cyberpunk rollout session prompts

Paste one prompt per fresh session in `uma-cyberpunk`. GH8B and GH8C can build against the published GH8A contract. [Shared rollout](three-game-rollout.md).

## GH8A · Versioned Edition release and save continuity

[Published compatibility contract](technical/edition-release-boundary.md)

## GH8B · Captain’s Calendar, Operations and readiness

```text
You are the implementation owner for GH8B in uma-cyberpunk. Work from current main in an isolated worktree and follow AGENTS.md. Read docs/three-game-ledger.md, docs/three-game-rollout.md and docs/handoff/tasks/edition-calendar-and-readiness.md before editing. Use the packet as your scope and acceptance criteria.

Start fixture scenarios and tests now. Integrate through the reviewed GH8A reader when ready. Complete the Captain’s Calendar social progression, weekly routes and eligible ground/bridge readiness. Ensure Operations and its retry/replay paths consume no social time, and commit mission results and any memory outcome once. Fit Morale into the existing readiness model with a single source for each effect. Verify both launch paths from normal Edition menus.

Read the packet’s source references and coordinate shared-file work at the named interface. Continue work that your packet can verify with invented fixtures while any Story or Art handback is pending. Follow the repository’s release and review rules. Use automated checks and CI for implementation proof. Keep installed-device acceptance as an owner handoff and skip local playtesting. Use approved Story and Art receipts for private inputs, following the repository’s owner-private rules.

Complete the implementation and authorized PR delivery. Report the PR, tests, preserved compatibility cases and any exact Story or Art handback still needed. For any staged release, report the candidate and retained versions, receipt, and remaining promotion gate.
```

## GH8C · Edition accepted Story and matching art cutover

```text
You are the implementation owner for GH8C in uma-cyberpunk. Work from current main in an isolated worktree and follow AGENTS.md. Read docs/three-game-ledger.md, docs/three-game-rollout.md and docs/handoff/tasks/edition-content-and-art-cutover.md before editing. Use the packet as your scope and acceptance criteria.

Start the Edition compiler validation, fixture intake and receipt tooling now. Use the reviewed GH8A reader and accepted UC43/GH8 handbacks for the named Edition slices. Match published General, Character and Sprite art to Edition slots, stage a candidate with retained predecessor, and verify the edition endpoint and asset bindings independently of Ranked. Promote only at the shared release gate after the precise Story handback and asset generation are accepted.

Read the packet’s source references and coordinate shared-file work at the named interface. Continue work that your packet can verify with invented fixtures while any Story or Art handback is pending. Follow the repository’s release and review rules. Use automated checks and CI for implementation proof. Keep installed-device acceptance as an owner handoff and skip local playtesting. Use approved Story and Art receipts for private inputs, following the repository’s owner-private rules.

Complete the implementation and authorized PR delivery. Report the PR, tests, preserved compatibility cases and any exact Story or Art handback still needed. For any staged release, report the candidate and retained versions, receipt, and remaining promotion gate.
```
