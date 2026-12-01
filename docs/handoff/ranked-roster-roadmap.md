# Ranked roster implementation roadmap

The next four-act campaign revision uses the confirmed 50 ranked groups and Story's approved relationships and placements. Deliver it through the existing campaign entry, station, calendar, equipment, ship command and tactics systems. The four-act and station roadmaps describe the shipped comparison build. This plan governs casting and progression for the successor revision.

## Scope and decisions

- The active personal cast is 50 Umas, 50 Generals and 150 Lieutenants, with 50 each of Elf Tanks, Tiefling Debuffers and Aasimar Medics. Exactly 22 live identities leave and 22 join. Treat each ranked group as casting data. The approved Story register supplies the relationships, branch choices, and when the game should evaluate them.
- Keep open recruitment across five systems after First Watch, independent Act I arcs, 25 fixed duos, 25 local bases and cutters, and five eligible routes into each system's capital. The proposal keeps 43 returning Umas' homes and 18 complete duos. Use the final Story placements to settle the seven open seats.
- Act III requires all five capital settlements and the launching duo's individual gates. Each cutter has two Umas, two cleared Generals and six returned lieutenants, two in each category. Ground deploys all ten. Act IV uses the five court outcomes and the established Seraine ending canon. Both Lark paths and post-ending play belong to the release.
- Open the ranked campaign at the existing `/campaign` entry. Start fresh for new installs. A pre-rework save must load through a one-time continuity pass. Use Story's exact `oldToNew` pairs where actor, gate and outcome semantics carry over, with a separate reviewed disposition for the other records. Preserve the selected release and unmodified save snapshot for rollback.
- The owner’s art session supplies approval and publication receipts. Engineering reconciles exact game destinations, presents available assets, and verifies the existing fixed combat appearances.

Private engineering inputs are under `content/roster-rework-2026-11-28/` in the game checkout. `roster-crosswalk.json` pins the Ranker and live comparison data. `retired-cast.tsv` lists the 22 removals. `dependency-audit.json` identifies 645 chapters, 3,832 scenes, 241 quest rows, 21 relationship profiles, 49 cutter visits, and other records with direct removed-ID references. Use that audit as the initial checklist and trace reassigned participants, aliases and name mentions separately. Keep original franchise content and named evidence in private content.

## Approved Story intake · 2026-11-30

Story has delivered 1,956 pinned chapters, 50 revised arcs, 25 duos and expeditions, all 22 removal identities and aliases, 475 relationship edges, 100 profiles and 150 shared nights with separate friendship check-ins. The Story parser returns zero errors and 50 legacy notices. The 18 authored route traces pass at Story level. That is source coverage. CY143 owns hosted gameplay evidence.

| Workstream | Intake result and next dependency |
| --- | --- |
| CY131–CY132 | Ranker, cast crosswalk and chapter hashes verified. The active Story projection loads with the supplied cast. Its casting labels had 18 stale keys that the game projection removes. Still wire the full game catalog, validate all live removal surfaces, and apply the approved save continuity rules. |
| CY133–CY135 | Runtime accepts an origin before sign-on and a ranked General clearance after residence. Consume the exact route entries, outcome selectors, supplies, facilities, bases and capital data next. |
| CY136–CY137 | All 3,959 authored relationship entries resolve in Story. Projected all 150 shared nights and 150 check-ins into the cutter visit contract, including completion, prerequisite and first-approach flags. Map profile entry and choice semantics to the current relationship and cabin paths. |
| CY138–CY139 | Normalize authored Tank, Debuffer and Medic roles to their explicitly approved shield, long-range and medic combat profiles. All 25 fixed formations pass the formation parser. Assign and verify runtime encounters, ship stations, logistics, debrief selectors and ground objectives. The private audit identifies 426 of 578 encounter entries without a direct or explicitly linked predecessor runtime binding. |
| CY140 | Resolve all 25 pairs of repair requests and battles which currently share one scene. Each battle depends on its preceding request. Record which Story scene backs the survey and which scene launches the battle. Complete the remaining finale selector and ending wiring. |
| CY141 | Verified the stored bytes for all 59 carried cuts and projected the exact scene and step destinations. Route the other 43 placement rows through review. The new cutter scenes support neutral staging until final assets are supplied. |
| CY142–CY143 | The private quest projection fails the full campaign check and pack at the overlapping repair entries. Complete the candidate and repeat the full graph, gameplay, migration, iPhone and hosted checks on one manifest before selection. |

Use the private receipts in `content/roster-rework-2026-11-28/intake/` for exact affected IDs, maps, art references and data. Public packets carry only aggregate status and generic runtime contracts.

## Packet graph

| Packet | Game delivery | Earliest start and merge dependency |
| --- | --- | --- |
| [CY131 · Catalog, timeline and intake](tasks/CY131.md) | Compatible campaign selection, pinned source contract, baseline and a checked continuity path | Start conformance and compatibility work from the live baseline. Candidate intake requires the pinned Story delivery. |
| [CY132 · Active roster and removals](tasks/CY132.md) | One identity registry and removal validator across game data, selectors and release artifacts | Start fixture and audit design with the confirmed Ranker list. Canonical export requires CY131 and approved cast placements. |
| [CY133 · First Watch, recruitment and Act I](tasks/CY133.md) | All 50 recruitable and individually playable through capture | CY131–CY132 and approved Act I bindings. Uses existing pre-expedition fits and the early battle bindings from CY138–CY139. |
| [CY134 · Custody, rehabilitation and returns](tasks/CY134.md) | Correct General phases and all 150 Lieutenant returns with residence and assignment eligibility | CY132, CY133 capture interface, local branch contract from CY135, approved Act II bindings. |
| [CY135 · Systems, bases and capitals](tasks/CY135.md) | Five system directories, 25 bases and 25 capital entry variants with five durable results | CY132, approved placements and capital exports. Merge CY134’s roster gates at the Act II exit. |
| [CY136 · Relationship state and UI](tasks/CY136.md) | Authored relationship rules, consent and route choices, milestones and readable relationship screens | CY132 and approved relationship register. Wire residence and clearance through CY134. |
| [CY137 · Calendar, Quarters and cutter nights](tasks/CY137.md) | Correct booking rules, personal and shared visits and full FA4 disposition | CY134 and CY136, approved visit and cue exports, CY139’s current-vessel state. |
| [CY138 · Three roles and ground tactics](tasks/CY138.md) | Explicit Tank, Debuffer and Medic roles, legal ten-seat deployments, encounter and replay integration | Audit role readers early. Implement from CY131–CY132 and approved mechanics or compatible fittings. Merge CY134’s returned/cleared state and CY139’s launch contract. |
| [CY139 · Cutters, logistics and ship battles](tasks/CY139.md) | 25 launches and routes, actual station eligibility, command outcomes and landing handoffs | CY132, CY134–CY135 and approved expedition/command bindings. Share the formation contract with CY138. |
| [CY140 · Finale and postgame](tasks/CY140.md) | Court ledger, formation, final operations, both endings and return to play | CY136, CY138–CY139 and approved finale and epilogue exports. |
| [CY141 · Presentation and removal closure](tasks/CY141.md) | Approved bindings, correct portraits and fixed sprites, active content cleared of all 22 departures | Begin destination inventory with CY132. Finish against all shipped paths and available approved asset receipts. |
| [CY142 · Full graph, progression and balance](tasks/CY142.md) | Whole-catalog progression, encounter, resource and device budget checks | Establish the baseline alongside CY131. Run the complete candidate once CY133–CY141 converge. |
| [CY143 · Player acceptance and release](tasks/CY143.md) | One verified candidate, normal checked deployment and evidence at the existing URL | CY131–CY142 closed on matching Story, runtime and approved asset pins. |

## Playable checkpoints

1. **Contract and removals.** While Story authors, inventory runtime consumers, capture the current build and budgets, prepare generated fixtures and define the catalog/save compatibility check. Accept one reviewed Story revision with its registers, per-act exports, dispositions and QA receipt. Freeze its pins for candidate integration.
2. **First Watch to capture.** On the real campaign UI, recruit an incoming Uma and finish her personal arc on a clean timeline with just her aboard. Check the other recruit routes in batch. Test alternate recruitment order and a different system.
3. **Rehabilitation to capital.** Carry that candidate forward through custody, care, six returns and capital commitment. Trace a different eligible local duo into its capital and an independent relationship booking. Exercise all five system results while unrelated duo work is unfinished.
4. **Expedition from the same timeline.** Launch a legal cutter on the five-capital timeline. Play ship combat, its resulting landing and ten-person ground battle, one deferred quarters visit, the target ending and return. Verify the same flow in the other systems by batch and representative play.
5. **Finale and release.** Play both Lark paths, confirm post-ending activity, and close the catalog, balance, device and removal receipts on the same hashes. Publish through the normal checked release path.

These are campaign acceptance points. A shared fixture or automated check may exercise the actual campaign paths. The shipped player experience runs from First Watch through Act IV in the normal app.

## Relationship to existing packets

| Existing work | Treatment for the ranked revision |
| --- | --- |
| CY83–CY90 and CY97 | Keep the working four-act architecture and historical receipts. CY133–CY140 replace the cast-dependent requirements wherever the roster or Story contract changes. |
| CY96 | Reuse intake, immutable content staging and verification. CY131 adds the ranked manifest contract and CY143 records the new release. |
| CY99–CY106 and CY116–CY126 | Keep the shipped features and actual station, calendar, navigation and economy behavior. Use the ranked registry and new relationship bindings for their actor-facing logic. |
| CY107–CY114 | Keep the existing publishing lane, timed splash player and portrait contracts. Recheck destinations affected by cast or Story through CY141. |
| CY91, CY125 and CY129 | Reuse mobile acceptance, resource and combat baselines. CY142–CY143 own repeat evidence for the new revision and report physical-device status explicitly. |
