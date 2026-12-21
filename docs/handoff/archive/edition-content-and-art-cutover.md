# GH8C · UC43 Story and Art cutover

Prepare the accepted UC43 Campaign Edition successor for hosted selection. Own source receipts, map and portrait/appearance bindings, staged archives and release verification. The already published Campaign Edition and Ranked book are recovery references. [Coordination plan](../../three-game-rollout.md) · [GH8A compatibility contract](../../technical/edition-release-boundary.md) · [GH8B Calendar and Morale contract](../../technical/edition-calendar-morale.md)

## Production cutover

UC43 selected `gh8c-uc43-native-2b78e0ef0fae` at generation `1797780379462894` with manifest
SHA-256 `543300a2d3517de94461a18c9b7ead14565481c960522377542c6706b0afd80f`. The hosted verifier read back all 406 payloads.
The retained RL1 manifest `gh67-791c9fe50d42-784a33840b76` at SHA-256 `27e1747f3005c6c0b4ec5e19eb9bd94b8d00947048db49ad74c4503670381cdd`
reopened through its normal pinned loader. The signed profile rehearsal kept active runs on
RL1 and backed up an idle profile after cloud reconciliation before adopting UC43.

The installed campaign kept Standard Base Art `base-edf6389d0783a1b699698fd4` at generation
`1797737517671730`. Ranked kept its release and save scope. Edition has 200 actor
bindings and 2,200 standard Base Art files. Ranked has 162 actor bindings and 1,567 files
across the same eleven slot types. The UC43 archive carries 338 exact approved Art files,
including its reviewed neutral. Missing berth, convoy, ground, settlement and optional Prism
scenery use the declared native presentation.

The automated path covers first contact, relationship and date outcomes, bridge and ground
resume, the pinned night replay and all four local Prism sign receipts. The authored ending
can render and retains its normal six-side account gate. See [protected CI](https://github.com/luismlorenzana/uma-cyberpunk/actions/runs/50642025812)
and [production deploy](https://github.com/luismlorenzana/uma-cyberpunk/actions/runs/50642424750).

## December 19 preparation receipt

GH8B is deployed at `8963925`. The private Story review handback and its one-date projection are under the BOOK-declared UC43 packet. Source acceptance and the matching Edition Art handback were pending at this rehearsal.

| Evidence | Result |
| --- | --- |
| Official RL1 readback | `gh67-791c9fe50d42-784a33840b76` at generation `1797601366004154`. The selected and archived manifests matched SHA-256 `27e1747f3005c6c0b4ec5e19eb9bd94b8d00947048db49ad74c4503670381cdd`, and all 64 data pages matched their pins. The BOOK importer produced the same Story and scenario revisions with 172 boards and 14 bridge sorties. |
| Accepted RL1 runtime | The pinned personal-night branch granted legacy rest once. The linked convoy and ground board won, took one rest use per lane, and reopened the saved inputs. The first clear and aftermath landed once and the capital settlement opened. The Captain stayed at Night while Operations advanced one watch. |
| UC43 review only | The date, placement and raw hash passed the shared binder before its full-coverage gate refused the one-date slice. The draft ran only in a private in-memory frame. The decline and stay each led to a convoy win, pinned ground resume, first clear and settlement entry. The decline spent zero Morale. The stay went 100 → 75 → 50 through bridge and ground. The Captain stayed at Free while Operations advanced one watch. |
| Art and selection | The carried roster portrait matched the official asset byte count and hash. The selected archive has no scoped convoy entry or secured image or Spire Relay backdrop. The second pointer read returned the same generation. Stage, refusal, prior generation and rollback exercises use synthetic storage in the publisher tests. |

For the first authored acceptance, use the exact scene, step and option in the private Story handback. Obtain the accepted `kit/handback/uc43.json`, complete dates and perks, verified relationship and visit registers, the updated bridge revision and anchors, and completed Prism intake. The matching Edition Art needs the berth and Spire Relay placements, the approved neutral and resolved outfit and expression cues, and the convoy entry and secured images. Date scenes pin the accepted dates digest. Board and bridge visuals keep the verified asset digests and their optional fallbacks. The private receipts identify the segment and retained predecessor for later staging.

## December 20 accepted Story intake

The accepted UC43 receipt and its reviewed option-length correction pass the normal BOOK
importer. The private Story-only candidate contains 68 verified payloads. It covers 200 crew,
600 dates, 480 visits, 14 bridge sorties with all 28 original anchors, 172 boards and five
Prism chapters. The private rehearsal verifies the accepted night and its pinned morning,
separate stay and decline, bridge and ground resume, receipts, replay and rollback. The live
Edition remains on RL1.

The reviewed cutover can use native venue and tactical presentation where an exact approved
scenery image is unavailable. The private audit classifies the shared date berth, both convoy
cues, the board backdrop, the settlement location and optional Prism scenery. Keep the exact
approved neutral bound to the date actor. A predecessor portrait can carry its verified seat,
outfit, file digest, byte count and archive fingerprint into the successor. Pass
`--carry-approved-art` to reuse the verified non-retired archive wardrobe and expression
bindings. The approval record stays with the original archive.

## Presentation preflight

Keep the scope, placement register, source PNGs and JSON report in ignored private storage. Take the exact consumers and revisions from the accepted Story and Art handbacks. Run the same command for a staged archive or add `--local <pack-root>` to inspect the candidate before upload. Both forms read the selected predecessor and verify its immutable archive and all of its payloads.

```sh
pnpm exec tsx scripts/story/edition-presentation-preflight.ts <private-scope.json> <approved-placement.json> [--local <pack-root>]
```

The v1 scope uses these fields. The [invented scope in the publisher tests](../../../scripts/story/hosted-edition.test.mjs) is a complete example.

| Field | Value |
| --- | --- |
| `schemaVersion`, `change` | `1` and either `story-and-art` or `presentation-only`. A presentation refresh requires equal Story and gameplay fingerprints. |
| `archive`, `previous` | Candidate and predecessor `release` and `manifestSha256`, plus the predecessor pointer's string `generation`. |
| `revisions` | Exact SHA-256 pins for `story`, `relationships`, `dates` and the accepted UC43 handback in `acceptance`. |
| `date` | Chapter, world, place and exact relationship milestone. Give the opening scene and step, the finale scene and invitation, decision, affirmative flag and morning step paths, and the opening portrait's outfit and emote step. |
| `bridge` | Sortie, entry and secured dialogue cue IDs, plus separate approved entry and secured assets. |
| `ground` | Chapter, scene and deployment step, mission, world, place, objective and the approved board backdrop. The placement register binds it in `boards` with `{chapter, mission, asset}`. |

Each Art pin contains the exact approved `id`, `sha256` and integer `bytes`. Opening, invitation and morning also name their placement as `location`, `scene` or `before` for a timed cut at the exact step. The same berth backdrop can cover the date and morning. Ship Casual can use an approved Street neutral when the scene permits it. An absent optional expression uses the approved neutral. Unplaced optional bridge cues use entry Art or the built-in bridge screen. Ground figures use available verified packs or built-in figures. A missing scenery image needs an explicit `{"native":true}` scope pin and a matching `nativeScenery` entry in the archive-bound placement register. Native declarations retain the standard venue, bridge UI or schematic board. They preserve authored geometry and never substitute for a portrait pin.

The report records the verified placements, allowed fallbacks, source pins, fingerprints and any required binding failures. The command exits unsuccessfully for a stale source or pointer, changed bytes, a missing required placement or an incorrect consumer. It only reads. An approved successor still goes through the existing generation-guarded selection and exact rollback workflow.

The invented archive tests cover a matching bind, an explicit morning cut and expression, missing required placements, stale acceptance and source pins, wrong consumers, same-byte asset aliases, incorrect digest and size, tampering, unchanged fingerprints on Art refresh and exact rollback. The production preflight binds the accepted UC43 receipt and its exact date and corrected relationship revisions. It verifies exact Art bindings and checks every native scenery declaration against the archived presentation.


## Prism and reviewer provenance

The five Prism chapters are a separate UC43 supplement. The importer checks the exact chapter, side, beat and SHA-256 in the canonical accepted handback against the frozen sync and normal Story files. It keeps the 1,140-chapter roster plan, the accepted visits and the dates as independent coverage checks. The Story reviewer and acceptance date must agree with the pinned relationship approval. The reader uses the recorded actor.

Open local signs from Homestretch Quarters and the Bridge entry in Decks. Each follows a recorded Edition milestone and reopens a paused sign on its pinned book. Lark remains the prerequisite for the epilogue, which needs the trusted account readback for all six Prism sides. The local sign checks grant no other world's sides. [Local milestone decision](../../decisions.md)

The normal BOOK check can carry an unchanged bridge approval through a wider Story revision using `--out <pack-root> --predecessor <release>`. It verifies the exact predecessor archive and payloads, compares the UC43 frozen relationship pin with that archive, and requires the same approved bridge register digest. A later successor may also carry it from the selected UC43 archive when the reviewed handback, optional response correction and exact relationship register all match. All current chapter hashes and cue anchors must still pass. A changed cue, consumer or source needs its own current approval.

A reviewed Captain response correction can use the canonical `kit/handback/uc43-relationship-options.json` alongside the original UC43 handback. Its schema 1 receipt pins the original acceptance and both relationship registers, and pins the before and after bytes of each amended chapter. The game reads the original from the accepted snapshot. It admits only shorter text in previously overlength Captain options and the corresponding chapter pins. The register's acceptance, existing branch outcomes and scene paths carry forward.

## Stage

- Take the accepted UC43 receipt and exact Ranker, story, relationship and register pins. Resolve each root through `BOOK.json` and verify GH8A’s chapter, cast, alias and branch binding checks. Document dropped candidate rows and their impact on playable dependency groups. Demonstrate the required chapters reach their aftermath and the declared Prism milestones in the local story scope.
- Treat the four-act art publisher and Campaign Edition presentation reader as distinct destinations. Bind authorized current edition backdrops, poses, captions, expressions, standard splashes and board/bridge art to the right archive and exact consumption point. Verify byte hashes and retain a fallback where the presentation is optional. Keep story/rules bytes stable during a presentation-only refresh.
- Run synthetic pack, staged upload simulation and readback checks while waiting for the accepted source. Use the existing archive staging, byte verification and previous-pointer precondition when the real candidate qualifies. Retain the prior authored archive and record the build and content pins separately.

## Acceptance and rollout

- Return the staged receipt with the exact approved inputs, release ID, expected selected generation, prior archive, optional fallback coverage, and compatibility verdict from GH8A. Confirm a paused chapter or run still fetches its recorded archive.
- With GH8B’s required outcomes verified, prove a supported date/decline branch, rank and readiness in ground and bridge, replay and one stable board or bridge art readback. Verify published manifest and assets from the selected candidate through the normal scoped tools.
- Promote the verified book through the existing owner-authorized delivery workflow. Keep this packet open while the accepted Story gate or required content is outstanding, and report candidate progress separately. Use the prior verified selection for rollback and preserve its referenced payloads.

[Hosted edition publisher](../../../scripts/story/hosted-edition.ts) · [Edition placement and coverage](../edition-integration.md) · [Four-act art synchronization](../../technical/four-act-art-sync.md)
