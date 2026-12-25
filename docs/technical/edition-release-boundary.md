# GH8A · Campaign Edition release and profile contract

GH8B owns Calendar and readiness. GH8C owns acceptance, staging and selection of the UC43 successor. GH8A supplies the reader, publisher preconditions and invented compatibility fixtures.

## Source adapter

Pass the private Story front door with `--book <path-to-BOOK.json>`. The game uses its local `content/story-authoring/BOOK.json` when present. BOOK schema 1 paths are relative to the authoring `content/` root. The importer resolves the link to the real BOOK before resolving the declared paths.

| BOOK role | Reader input |
| --- | --- |
| `roles.text` · `chapters` | Authored chapter documents |
| `roles.text` · `worlds` | Authored world and location documents |
| `roles.text` · `relationships` | Accepted `register.json` and the chapter files it pins |
| `roles.registers` · `casting.json` | Stable actor, outfit and speaker declarations |
| `roles.registers` · `registers` | Parties, plan, enemies, duets, approved visits and bridge dialogue |

Each listed role must resolve once. The check reports all missing or invalid roles. The importer retains the legacy `--dir` and `UMA_CYBER_EDITION` inputs; with neither and no local `BOOK.json`, it reads the story home's `../uma-story/books/cyberpunk/book`. The old authoring-side `cyberpunk-edition` link stays for older consumers. The new adapter writes `edition-source.json` with adapter version 1, the BOOK file digest, the role paths and the digests of their admitted files. `source-pins.json` retains the exact input digests, including approved supplements and optional presentation. Story, bridge Story, scenarios and Art report their own revisions.

The existing register compiler validates actor, seat, party, sister-party, chapter and enemy references. The importer checks objectives and boards against each legal deployment, including fixed casts and selectable pairs. The duet, relationship and bridge readers validate their approved registers and any chapter or anchor digests. Presentation binds the Story revision, the relationship revision for social scenes, and exact chapter, scene, step, speaker or sortie placements. Edition PNGs are content-addressed. Published combat sprite references retain their external file digests. GH8C verifies those external bytes in the existing Art lane.

## Profile continuity

- The 40-party GH6/GH7 slot is `cyber.edition.v1.575.1664.authored`. Its device and scoped cloud keys stay usable. The 50-party legacy profile and development frames keep their original scope. Ranked retains `/campaign` and its own save and release paths.
- Manifest schema 1 stays readable. Schema 2 records `continuity.profile` separately from the currently compiled party and canon revisions. `continuity.prior` holds the predecessor's immutable release ID and exact manifest SHA-256. A versioned authored pack requires `--predecessor <release>` and the predecessor manifest and payloads in its output root.
- The packer verifies the predecessor bytes and compares save-facing party, seat, actor, pair, chapter and bridge identities. Existing chapters must retain their registered plan, prerequisites, mission IDs, objective kind and outcome flags. Existing relationship activities and stay bindings keep their save-facing meaning. Compatible releases can add supplemental chapters and update presentation or display labels. Revision changes are recorded independently of the inherited profile key. GH8A defines no re-key mappings. Seat, actor or chapter re-keys and incompatible legacy scopes require a separate migration decision before adoption.
- The first UC43 successor can move a personal-night morning cue within the same approved branch. The same seat, stay flag, scene graph and choice structure must still verify. Paused dialogue and memories retain the morning cue of their recorded release.
- An unmarked profile opens the verified root of its archive chain. A marked profile uses its exact archive, even when a newer pointer is selected. The device can save its existing pin while paused. Forward adoption requires a successful cloud reconciliation, a verified path through each declared predecessor and a checkpoint with no open chapter, conversation, upcoming appointment or away expedition. The device backs up the departing snapshot to `<device-key>.before.<predecessor-release>` at each step before saving the new `book` binding. A failed sync, unresolved conflict or missing intermediate archive defers adoption. Cloud uploads still compare the revision within the existing slot.
- Active dialogue and operations resolve `run.release` before looking up the chapter plan. A memory resolves its own archive before replaying recorded choices. Missing or offline uncached archives show recovery and keep the saved reference. Local verified data can reopen offline. When the selected pointer rolls back, an already-adopted profile keeps the book it saved. Retain both archives and their payloads through rollback.

## GH8B consumption points

- Story owns the branch outcomes admitted by the pinned chapter plan, accepted visit registers and the relationship activity register. The game reads stable flags and branch receipts. Chapter completion records that the visit happened. A stay needs its pinned affirmative branch and morning step. Preserve the existing `restGranted` deduplication and the recorded memory choices when adding Morale or weekly date effects.
- Ground prepares the snapshot in `EditionScreen.groundRun` and commits the frozen input, deployed seats and readiness when the board starts. Resume and retry use the saved input and actions. Ground victory uses the mission identity and first-clear receipt.
- Bridge freezes the cutter and crew stations, input and readiness in `launchEditionBridge`. Launch pays supplies once. `settleEditionBridge` commits the cleared approach and advances the operations watch once. Social bookings and readiness use `editionRelationshipWatch`. Reopen uses the archived plans and saved snapshots.

## GH8C stage and rollback

1. Confirm the accepted UC43 handback and the exact prior authored release. Record the Story receipt, Ranker and register pins, build commit, asset inputs and any unresolved coverage. Compare `campaign:edition check --book <BOOK.json>` with the receipt.
2. Populate the private output directory with the verified predecessor archive and payloads. Run `campaign:edition pack <candidate> --book <BOOK.json> --out <pack-root> --predecessor <prior>` with approved scenario and presentation flags as required. Read the compatibility verdict and versioned source receipt. Dev frames use `--frame` for local selection and are refused by the hosted publisher.
3. Run `campaign:edition:hosted verify-local <candidate> <pack-root>`, `stage <candidate> <pack-root>` and `verify <candidate> <candidate-manifest-sha256>`. Staging writes immutable files and retains the existing selection. A changed hash or missing predecessor blocks promotion. Compare Story and gameplay bytes for a presentation-only refresh.
4. Read `campaign:edition:hosted selection`. Record the selected predecessor, manifest SHA-256 and generation. After GH8B and the accepted-content gates pass, run `select <candidate> <prior> <generation>` through the hosted command. Read back the pointer and verify the candidate through the normal archive reader. For rollback, read the current generation and use `select <prior> <candidate> <generation>`. Retain the immutable candidate for saves already bound to it.

## Automated evidence

The invented predecessor and successor exercise source resolution, stable slot carry, changed actor and chapter rejection, a saved ground board, a paid bridge sortie, old night memory, unavailable archive recovery, appointment preservation, stale upload and Ranked save isolation. A profile that skips two selected releases resolves to the correct original archive and advances only after cloud reconciliation. A missing intermediate archive keeps a pinned profile playable on its recorded book. Hosted storage fixtures exercise stage, incorrect hash and generation, missing predecessor, frame refusal and rollback. The checked pull request is the implementation receipt. GH8C still needs the accepted UC43 receipt and the exact reviewed Story and Art inputs before staging an authored successor.
