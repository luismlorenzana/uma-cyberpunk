# Full campaign edition implementation roadmap

The [relationship rework](edition-relationship-rework.md) specifies the independent calendar, Crew Book, authored relationship progression and combat benefits for the re-cut.

**Status on December 21, 2026.** The Campaign Edition is live with **40 parties**, on the synced book (UC43). This plan was written on December 13 for 50 parties, and the edition was re-cut to the Ranker's 40 on December 17 (re-cut record (`books/cyberpunk/briefs/edition-story-debrief.md` in the story home)). The counts table, the scope and the acceptance matrix below give the live figures. The package notes, GH3-01 to GH3-21, are kept as written for 50 parties: read their counts through the table. Current work is the two-party release, in [the issues](https://github.com/luismlorenzana/uma-cyberpunk/issues).

## The counts, then and now

| Count | This plan, 50 parties | Live edition, 40 parties |
| --- | --- | --- |
| Parties and sister pairs | 50 and 25 | **40 and 20** |
| In each of the five systems | 10 parties, 5 pairs | **8 parties, 4 pairs** |
| Playable Umas | 250 | **200** |
| Leaders at a capital or Queen node | 10 | **8** |
| Umas on an expedition or in a final battle | 10 | **10** |
| Chapters, with nights and evenings | 1,420 | **1,140** |
| Prologue and Act I chapters | 725 | **580** |
| Act I ground boards | 150 | **120** |
| Capital, expedition and finale boards | 5, 50 and 7 | **5, 40 and 7** |
| All ground boards | 212 | **172** |
| Bridge sorties, and the chapters they open | 14 and 33 | **14 and 28** |
| Pair cutters | 25 | **20** |
| Personal nights and party evenings | 250 and 50 | **200 and 40** |
| Two-Uma visits | 491 | **480** |
| Dates | None | **600** |
| Private cabins and reserve berths | 280 and 30 | **280 and 30** |

Sources: the GH5, GH6 and GH7 records (`books/cyberpunk/briefs/edition-story-debrief.md` in the story home) and the UC43 cutover.

## The plan

**December 13, 2026.** The delivery target is one fully playable edition inside the normal installed iPhone app, from Home through Lark and continued play aboard. The release includes all four pillars, a reclassable roster, the Homestretch and cutter fleet, and the complete ground and bridge campaign. Use one edition save from start to finish.

The [current integration receipt](https://github.com/luismlorenzana/uma-cyberpunk/issues/208) tracks implemented systems, acceptance evidence and pending handbacks against this roadmap.

Internal integration builds can prove pieces during development. The owner-facing release is the complete edition. This replaces the earlier proposal for an Act I-only installed handoff. The ranked campaign keeps its own book, save slot and selected content. Normal checked deployment moves the app. A separately verified content selection and new-game default govern the edition rollout.

- [Visual roadmap](previews/edition-implementation-roadmap.html)
- [Edition handbook](previews/edition-handbook.html)
- [Game design and act gates](campaign-edition.md)
- [Detailed progression contract](edition-progression.md)
- [Bridge implementation and acceptance](https://github.com/luismlorenzana/uma-cyberpunk/issues/211)

## Scope and starting evidence

| Domain | Full delivery, at the live counts | Starting evidence, December 13 |
| --- | --- | --- |
| Campaign | Five systems, 40 parties of five, 20 sister pairs, 200 playable seats. Prologue, four acts, Lark and return to Homestretch. | GH2 verified 725 chapters through boarding. NE3-R accepted 395 later chapters. |
| Ground | 172 ground boards. Act I has 120, Act II five, Act III 40 and Act IV seven. | GH2 verified 150 Act I boards. Five-seat deployment, legal replays and protected Collar rescues are proven. Ten-seat deployment engine exists. |
| Bridge | 14 separate game phases. Five capital sorties, a Gate crossing and six shared approach sorties, then Concord and Hush. | Initial profiles passed the existing reducer at minimum hull, power and zero drills. |
| Management | Homestretch, 280 private cabins after the two Habitats, 30 reserve berths, duties, industry, maps, stock, and one shared plus up to 20 pair cutters. | Branch proof for 250-seat housing and both projects. Ranked runtime offers reusable duties, production and logistics. |
| Relationships | 200 personal bonds, 200 personal nights, 40 party evenings, 600 dates and 480 two-Uma visits with the Captain. | NE3-R bonds accepted. NE4 nights and party evenings are scoped. Two-Uma pair register and scenes are a separate delivery. |
| Installed game | Owner-authenticated content and save, campaign picker, background resume, offline recovery, compatible archives and physical iPhone sign-off. | Ranked app already works in production. GH2 edition preview and GH3 housing are separate builds. |

The base register contains 1,140 chapters, including nights and evenings. Supplemental bridge cues, dates and two-Uma visits have their own approved scope and coverage receipts. All 172 ground boards and 14 bridge phases are part of the same campaign, with their own receipts and a total of 186 combat operations. Replay is read-only. The ranked app content uses the ranked slot.

## Decisions that let work start

From here to the acceptance matrix, the plan reads as written on December 13, for 50 parties.

| Topic | Working rule | What closes it |
| --- | --- | --- |
| Party and roles | Preserve fixed parties, named Story seats and Leader stars. Any Uma can change to any of the five ground classes between operations. Use the one-of-each preset as the starting and reset option. Keep ship job, drills and relationships with the person. | Verify effective fitting and objective tools after every class change, role coverage shown before commit, and archived battle input unaffected. |
| Ground scale | Five on Act I boards. Up to ten controllable Umas on later boards. Use ten for authorized capital, expedition and selected finale formations. | Verify full formations on iPhone. Use objective, terrain and encounter design for scale. |
| Ground advancement | First-clear XP goes to the deployed ground formation. Bridge service earns drills in its own track. Set an explicit tested catch-up floor for mandatory later formations. Repeat battles support practice and bounded salvage. | Calibrate the ranked curve against edition progression. Story-only runs with stock fittings must clear the full route without XP grinding. |
| Relationship timing | Trial ranks 0–4 at 0, 30, 60, 100 and 150. +10 per accepted bond response. Finish the first bond and use the first available Night at rank 1. Friendship can complete the same eligibility chapters. | Balance focused, rotated and deferred nights at 10, 50 and 250 residents. Test a starting allowance of two short Night contacts or one authored long visit per Night. |
| Two-Uma visits | Use owner-reviewed Ranker picks as candidates for an explicit authored pair list. Two members and the Captain, both personal nights complete, proposed rank 2 for both, presence, and each person's agreement. The NE4 party evening stays a separate five-person event. | Story approves the exact set and supplies usable consent, friendship, deferral and staging. Every approved pair is playable. The number of authored pairs is an input. |
| Cutter and fighters | Homestretch is the carrier and long-term home. The 14 phases use the shared or appropriate ten-seat cutter. Four bridge roles govern battle, with a fifth support Uma available for staging. Fighters use Intercept and Strike. | Full voyage, bridge and ground transition evidence. A dedicated five-seat hull or direct fighter control would be a separate product decision. |
| Enemy rank | Keep the accepted enemy slots and behavior. Use district commander as the proposed player-facing title for the local Seraine officer, subject to Story continuity review. Preserve existing IDs. | Story reviews the third Act I operations and returning opposition in Act III. Removing the actual returning encounters would change the approved campaign and requires an owner ruling first. |

The game lane has enough information to begin. The remaining inputs needed for release are **accepted NE4**, the **14 bridge cue handbacks**, an **approved two-Uma pair list and authored visits**, and a **verified approved art coverage sheet** for the edition. These affect specific bindings and release acceptance. App, save, station, combat, progression and scheduler work can begin on the existing frozen contracts. Exact reward numbers and balances are implementation outputs, based on playthrough evidence.

## Execution sequence

| Sequence | Game packages | Parallel handoffs | Complete checkpoint |
| --- | --- | --- | --- |
| [Integrate the edition](#engineering-foundations) | GH3-01 to 03 | Story prepares the accepted source pin and open handbacks. Art audits the 250-seat consumer list. | One edition branch and save own the full roster, route state and common calendar. |
| [Build rules and systems](#full-systems-on-homestretch-and-the-battlefield) | GH3-04 to 08 | General art and character inputs use the first exact binding sheet. Sprite Art validates reusable form coverage. | Station, navigation, layouts, reclassing, equipment and XP all run on the edition identity and state model. |
| [Connect every route](#campaign-completion-and-player-screens) | GH3-09 to 12 | Story delivers bridge cues, NE4 and the approved pair register. Art reviews actual scene anchors. | All five capitals, all 25 expeditions, finale and the full relationship loop run from their real screens. |
| [Finish presentation](#cross-lane-handoffs-and-private-publication) | GH3-13 to 18 | Story and all art lanes reconcile approved inputs against the integrated catalog. | One private candidate has complete gameplay, verified visual consumers and release-safe navigation. |
| [Balance, verify and release](#balance-acceptance-and-release) | GH3-19 to 21 | Physical iPhone play and owner review, with receipts for both game slots. | Normal installed app opens and resumes the full edition. Select the new-game default after the complete gate passes. |

Each package closes with an integrated build, real campaign entry and output, release pin or code revision, and evidence. Implementations may land in parallel by dependency. Use the full authored campaign as the context for every test. Checkpoints validate completed flows, then work continues across the full scope.


## Engineering foundations

### GH3-01 · Reference branch and frozen edition catalog

**Owner:** Game with Story. **Needs:** GH2 PR 121, housing PR 120, Engineering PR 122, the accepted NE3-R snapshot and edition registers.

- Start from the full-Act-I GH2 commit. Integrate GH3 housing and Engineering onto that base. Reconcile diverging progress readers before widening storage. Retain the existing checks, earlier private releases and the exact NE2 resume evidence. Use the handbook, decision log and bridge register on the same implementation branch.
- Re-import, pin and compile accepted Story and the private Ranker revision. Validate all 250 seat identities, 50 party presets, 25 sister pairs, five systems, all 1,120 spine chapters, exact objective and enemy slots, cast fallbacks and phase boundaries. Later NE4 and the supplemental bridge and pair packs plug into the same compiled graph. Game adapters own bridge prerequisites without resetting Story IDs or consuming the ground version of its result.
- Build a reachability and coverage report with each prerequisite, producer, paid or time-bound recovery path, and the owner of each settlement. Reject missing scenes, duplicate identities or receipts, wrong route consumers and circular unlocks. Make all 50 parties visible from start and keep any zone or board lock readable through game labels.

**Closes when** the combined branch imports NE3-R through the actual pack path, replays GH2, and loads an archived in-progress chapter and battle. The exact release and pin are recorded.

### GH3-02 · Installed campaign selection, owner save and caching

**Owner:** Game. **Needs:** GH3-01 identity contract. Can start with its fixtures.

- Resolve campaign and owner session before selecting the save repository or loading a chapter. Add a supported edition entry and picker in the normal web app. Gate visibility on a valid owner-authorized edition manifest. Start, resume and switch using explicit campaign identity. Normal offline boot opens the last valid local book when possible. An unavailable edition shows a recovery path while the ranked slot stays accessible.
- Add edition-specific server and device persistence on the existing owner authentication. Scope request, local cache and server record by campaign, owner and compatible roster/canon version. Separate reviewed content pointers from saved progress. Add save revisions and idempotent effects. Reject stale writes and let the player resolve legitimate cross-device conflicts. Preserve pending Story, battle and cinematic inputs against immutable archives. Test an empty edition, existing ranked save and authored GH2 local data. Offer a deliberate one-time GH2 import only for an empty, compatible edition slot.
- Measure max save and load with 250 Umas, 25 registered cutters, 212 ground receipts, 14 bridge receipts, relationship logs and one or more pending archives. Load immutable story pages and approved art on demand. Foreground/background and service worker upgrades must keep required cached content and preserve the selected route.

**Closes when** a normal app build can select or resume either scoped save and recover from a content error, a stale write, interrupted load and an offline/online transition. Production selection remains disabled until acceptance.

### GH3-03 · Resident presence, watches and receipts

**Owner:** Game. **Needs:** GH3-01 seat IDs and GH3-02 save versioning.

- Reconcile one edition clock with Duty, Free and Night. Model station, planet, boarding, berth, voyage, shore assignment, duty and appointment presence. Derive eligibility for work, visits, bridge and tactics from the same state. Reserve crew and equipment before committing a paid or in-flight activity. Show how and when crew return.
- Make advancement deterministic. A stable transaction and elapsed-watch receipt settle each project, shift, travel leg, contact and mission effect once. Forecast projected changes before explicit watch advances or multi-watch routes. Reading help, browsing, replays and an uncommitted action have no clock effect.
- Preserve accepted flags and branch-local progress across reload and retries. An all-or-nothing pair boarding admits ten and grants its supplies once.

**Closes when** 25 boardings in two different system orders, a pending shift, an interrupted move, a cancelled operation, and duplicated approval requests produce consistent assignment and inventory state.

## Full systems on Homestretch and the battlefield

### GH3-04 · Homestretch Home, housing and Engineering

**Owner:** Game. **Needs:** GH3-01 and 03. **Art:** GH3-15.

- Integrate resident search and room assignment, the ship cutaway, deck/room affordances, status and direct links to Quarters, Engineering and watch controls. Expose all destination screens from start with a readable unlock and route to the prerequisite.
- Wire the branch-proven Core at 20 private cabins plus 30 reserve, Habitat A at 18 Ship Alloy and two watches, Habitat B at 55 after A and five watches. Confirm first-boarding commissioning and pair Alloy receipts. Promote reserve, then waiting residents when rooms open. Respect valid assignments and the same eligibility when a resident temporarily deploys.
- Complete edition Engineering beyond housing. Scope reactor bank and power priority, life support and provisions, fabrication and rig repair, infirmary and recovery, shipyard and commissioning, and any relocation support required by the accepted routes. Each implemented module gets cost, power, staffing, output, timing, dependencies and a visible effect. Preserve service access through shortages and retire custody/rehabilitation modules from the edition's required routes.

**Closes when** Home routes to all real rooms, both projects fit all 250 with 30 free private cabins, overflow admission works before upgrades, queued work resumes after reload, and every funded module has a measurable effect on the common save.

### GH3-05 · Duties, resource economy, industry and recovery

**Owner:** Game. **Needs:** GH3-03 and GH3-04 service contracts. **Balance:** GH3-19.

- Adapt ranked duty assignments, automated fill, production, demand and upkeep. Show current outputs and changes per watch. Connect planet mining or salvage and settled capital services to real material and supply sinks. Separate Ship Alloy and Hangar materials, Fuel and Provisions, and ordinary versus mission-reserved stock. Forecast before competing spending, travel and construction.
- Link Cargo, workshop, fabrication, power and repairs. Make transfers atomic on both vessel and station. Keep critical-path housing, a baseline cutter, issued gear, recovery, fuel and provisions obtainable through scripted or sustainable baseline routes. Restrict relief to the exact pending mission or leg deficit in the named vessel's ledger.
- Record costs and supplies from the ranked foundation as initial comparison inputs. Balance Edition values in context, including upkeep at 10, 50, 120 and 250 residents, the five capitals, 25 cutters, and the 14 ship phases. Specify why each shortage is recoverable and where the player goes.

**Closes when** story-only, voluntary-upgrade and depleted saves can all recover from the actual UI. Quantify production, demand, spend, stockouts and relief. Show no negative inventory or duplicate settlement after reconnect.

### GH3-06 · Star map, planets, ports and fleet

**Owner:** Game. **Needs:** GH3-03, 04 and 05 contract. **Story:** GH3-14. **Art:** GH3-15.

- Connect five systems and actual destinations, ports, capital approaches, Reach lanes, the Palinode corridor, Gate and Lark. Show route, map, locked reason, arrival window, stores and travel cost. Supply reachable ports, repeatable civilian locations where approved, and named safe berths. Audit Story's regional event-table warnings for the Reaches, Palinode border and civilian lanes. Choose and verify authored or generic coverage deliberately.
- Build the shared cutter after its first authorized capital entry and the 25 charter records tied to sister pairs. Require the reveal and the pair's two ship chapters before commissioning the baseline pair hull. Use two parallel berths and two watches per baseline hull as the starting economy. Freeze cutter ID, home berth, manifest, integrity, payload and active assignment. Allow one underway voyage, plus parked safe-berth contexts and resume.
- Forecast planned outbound and return legs, hull and watch budgets, stocked provisions, and at least one fuel reserved or the higher actual emergency return cost. Visible docking and recall, emergency repairs and return flows recover a depleted ship without granting progression. Use exact route receipts.

**Closes when** an install-equivalent edition shows every system and route, each of the 25 pair cutters can be commissioned with reachable support, and a low-stock voyage can park, repair, recall a member and legally resume.

### GH3-07 · Full reclassing, effective stats, fittings and XP

**Owner:** Game. **Needs:** GH3-01 stable seats and GH3-02 save model. **Balance:** GH3-19.

- Give all 250 Umas unrestricted access to the five ground classes at party prep or Hangar between operations. Preserve Story seat, capital Leader eligibility, job, drills and rapport. Offer an issued default preset with one of each class, individual active fits, ownership, gear comparison and restore. Show Load, Capacity, effective stats, armor, Charge, movement, range and required tools. Provide actionable recovery before a forbidden fitting or objective.
- Use the actual effective class, assigned gear, bands and legal role capabilities in the frozen battle input. Accept fully reclassed compositions and test objective tools, not class quotas. Keep fixed combat presentations so gear swaps and reclassing do not trigger a new sprite generation or item composition system.
- Award first-clear ground XP to the frozen deployed formation irrespective of kills or role. Track bridge drills separately. Solo Home and Errand grant their Story progression. Test the ranked curve as the first reference, including 225 XP for three 75-point clears. Build a tested, visible one-time readiness floor for mandatory late deployment, bounded armor or advancement, a decision on Laser/subclass gates, and the effective rules for Battle, Roster, Equipment, Progression and debrief. Repeatable optional rewards are bounded and cannot be needed to reach a mandatory fight.

**Closes when** profile, deploy and results agree for a fully reclassed party, a late Leader and a non-Leader, every objective still has a legal tool path, and dated rewards, paused fits and retries resolve once.

### GH3-08 · All ground missions and verified later formations

**Owner:** Game encounter implementation with Story and Sprite Art. **Needs:** GH3-01 ground contract and GH3-07 deployment adapter. Starts board authoring on accepted briefs before the UI is ready.

- Preserve and re-verify all 150 Act I boards with real default and reclassed fits. Keep the protected civilian harmless and confirm the route-specific escort seat. Author the later 62 boards against accepted objectives, with five capital, 50 expedition and seven finale layouts. For each bind terrain, spawns, objective, roles, actor and enemy slot, sound/art cues, results and recovery.
- Field the ten local Leaders in each capital, both parties in each expedition, and the chosen pair at Concord or Hush according to the accepted finale contract. Verify node cast and prerequisites from Story. Keep ten active friendly seats as the hard ceiling. Test how height, sightlines, move, Cover and Reboot work in dense formations. Author real telegraphs and legal responses for each required mechanic.
- Run seeded victory and loss proof where relevant, missing/illegal input checks, and a pass through deployment, action, retry and real aftermath. Report legal replays as such. Require actual interactive device checks for high-density and exceptional mechanics.

**Closes when** every ground board resolves through the campaign on a validated route, with exact cast and authored outcome, and readable normal-play controls. Seeded evidence supplements hands-on play.

### GH3-09 · Bridge combat and paid sortie phases

**Owner:** Game. **Needs:** GH3-02, 03, 05 and 06 contracts. **Story:** GH3-14. **Art:** GH3-15 to 17. Existing GH3-SC1–SC5 deliver this package in sequence.

- Share the bridge reducer, command forecast, controls, true results and cinematics. Add edition adapters for the paid input snapshot, crew and ship identity, turn log, skips, retries and settlement. Cap active bridge stations at four. Choose them from the local Leaders or the selected expedition ten according to the phase. Tie fighter Intercept and Strike to existing orders and frozen Pilot. Show factual fallback and exact outcome when art is absent.
- Implement the 14 registered phases. Five capital wins open five ground deployments. One Gate clears the crossing chapter, and five Reach plus one Palinode win grants shared scope to three local pairs per Reach or ten Palinode consumers. Concord and Hush each bind one pair to that chapter until its ground result. Preserve the valid first boarded default and a ready alternative. Pending deadlines and losses can be recovered at actual berths.
- Keep minimum integrity 8 and reactor 3 as the no-training reference. Baseline charges total 18 fuel and 21 provisions across the 14 first wins, exclusive of travel. Show launch debits and return reserves once. Trial numbers can change with measured full-route balance.

**Closes when** all 14 operations pass in the real edition, their 25 consumers route correctly, and all game and Story outcomes remain scoped. Verify mid-turn reload, cinematic skip, loss, paid retry, safe withdrawal, repairs, and exactly-once settlement.


## Campaign completion and player screens

### GH3-10 · The actual Acts II–IV campaign graph

**Owner:** Game with Story. **Needs:** GH3-01, 03, 06, 08 and 09 contracts. Can wire accepted scenes and compile the graph as systems land.

- Act II. After a pair boards, open its two ship chapters and ten personal bonds. Capital gate uses five same-system pairs, ten Leaders, bridge insertion, ground objective, and the capital settlement. All five settlements open the reveal.
- Act III. Use the reveal, Gate and existing crossing chapter. Route the first three pairs per system to the proper Reach and the last two per system to Palinode. Each pair needs both ship chapters, cutter readiness and its approach clearance. Preserve 25 individual ground pairs of Reach and General operations, then their 25 homecomings. Restore crew, cabin availability and material on the correct return.
- Act IV. Each of five Queen nodes requires all five local homecomings. Concord follows the five nodes. Respect the selected pair through each Concord or Hush bridge and ground result. Offer available alternatives and the authored exact speaker fallback. The Hush ground outcome enables Lark and the accepted soft ending. Reopen the authored post-ending activities and preserve all other progress.
- Surface the real locations and next actions across Navigation, Roster, Operations, Bridge and Quarters. Explain unmet conditions at source. Keep authored ending choices and crew interjections scoped to their actual chapters.

**Closes when** a real edition save reaches Lark without manually seeded progress and can resume post-ending. The five capitals, every pair expedition, all five nodes and the separate finale selections have coverage.

### GH3-11 · Captain rapport ranks, personal nights and party evenings

**Owner:** Game and Story. **Needs:** GH3-03 presence, GH3-10 ship/bond feed and approved NE4 for final content acceptance. Engine and UI can proceed against the existing schema before approval.

- Build seat-level rapport and first-clear choice receipts, friendship and chosen romance state, rank preview, next milestone and chapter history. Treat the approved NE3-R bond choices as the source. Start with the documented five thresholds and keep chapter, rank, presence and consent as independent rules.
- Deliver the 250 personal nights and 50 party evenings through real Quarters and calendar screens. Unlock the first personal visit shortly after the bond in Act II. A five-person evening follows the five personal night chapters. Friendship is a complete route. Defer, decline, safe-berth absences, duty conflict and reschedule remain readable. Scheduling is integrated with the existing shared watch and no affinity decay, and has no required impact on combat gates.
- Use authored staging and exact visual cues. Save before committing watch costs or the next state, and reconcile once. Test visits and competing appointments at 10, 50 and 250 residents, with a focus rotation, group availability, post-mission return, deferred overnight and replay.

**Closes when** all 250 bonds and approved 300 NE4 chapters resolve through the scheduler and player screens, with clear route choices and actual consent behavior. Calendar rhythm passes full-roster balance.

### GH3-12 · Two-Uma visits, authored from the Ranker

**Owner:** Game with Story. **Needs:** GH3-03 and 11 contracts and explicit Story-approved pair handback. Can implement with private synthetic fixtures until the real approved list lands.

- Add a stable pair register and reader keyed to two actual edition seat IDs, with own scene, dialogue and art mappings. Accept cross-party eligible pairs. The Ranker supplies authoring candidates. The Story pack defines permitted play. Track the exact number entering the release, with one full acceptance run over each approved gate/reference.
- Require completed individual nights, the balanced starting rank floor for both, both present and distinct, schedule eligibility, and a fresh choice from both. Define friendship, defer, absence, and continuation cases. Show relationship context, eligibility reasons, and reschedule links in Roster and Quarters. Use the shared calendar cost and commit each person's result once. Preserve the booked and recorded pair across retries, relaunch and replay.
- Supply a neutral or approved two-person visual path, with exact step order and portrait return when used. Pair scenes are a separate supplemental delivery to the frozen 1,420-chapter base.

**Closes when** every approved pair's data is playable and checked, including cross-party selection, unequal readiness, one refusal, postponement, friendship and a reload. An unsupported pair never appears as a playable scene.

### GH3-13 · Player UI and installed interaction

**Owner:** Game and design. **Needs:** GH3-02 through 12 for final integration. Build using real screen entry points throughout.

- Home is Homestretch once a pair boards. Before then show the active opening and the full system/party choice. A compact bar shows watch, essentials and current location. Offer visible locked features with plain prerequisites and deep links to the next legitimate action. Preserve state and selection when traveling between menus.
- Complete the actual screens: roster and chapters, character stats/reclass/gear, ship rooms, Engineering, duties, cargo, Hangar, Navigation and planets, Bridge, Operations, relationships and calendar, expeditions, finale, dialogue and both battle HUDs. Provide filters, progress, costs, disabled reasons, forecast and aftermath where useful. Include retry, pause, return, change review, recover and replay from their normal locations.
- Use player-facing task names, action labels and authored locations. Keep raw IDs, test fixture labels, debug/preview affordances and fallback boilerplate out of the installed flow. Make first render, touch targets, text, safe areas, low motion, dense formations and font scale work at common landscape iPhone sizes.

**Closes when** all owner tasks can be found and completed from their actual menus with no unreachable screen, dead-end interaction, opaque gate or step that requires debug state.

## Cross-lane handoffs and private publication

### GH3-14 · Story acceptance and game placement handback

**Owner:** Story authors and approves; Game reviews and binds. **Starts now.**

- Pin the accepted NE3-R spine and deliver exact IDs, objective/aftermath slots, cast, named and positional fallback, local capital gates, homecoming and finale outcomes. Review the proposed district commander wording through the accepted third Act I operations and Act III returning opposition. Preserve stable IDs, mission roles, chapter and flag meaning. Escalate only an actual change to an enemy, route or ending.
- Deliver supplemental cues for all 14 bridge phases on the existing contract Story bridge packet (`books/cyberpunk/briefs/ship-combat-story.md` in the story home). Resolve exact insertion point, comparison revision, station speaker, permitted cast, result and fail/withdraw lines, subtitle and any art cue.
- Finish and approve 250 personal nights and 50 party evenings. Deliver consent and deferral semantics, day/watch/time requirements, exact conditions and paid/finished points, scene steps, branches, speakers and portrait/show/hide/return. Supply approved two-Uma pair register and all scenes from reviewed Ranker candidates. Use explicit two-seat identity and category. Include a friendship outcome and eligibility trace. Keep those IDs separate from the operations' sister-pair keys.
- Record release pin, per-source hashes, checks, total cohort coverage, and issues by exact chapter or paired visit. Game submits only genuine format or narrative blockers, with a recommendation. Keep private Story in the Story workspace.

**Closes when** all four deliverables are approved and game can bind every required scene without inventing text, pair relationships or replacement outcomes.

### GH3-15 · General Art and location presentation

**Owner:** General Art; Game supplies real scene and UI consumers. **Needs:** GH3-01/04/06/10 consumer registry. Starts inventory against the frozen actual setting list.

- Triage approved sources for Homestretch exterior, habitats/cutaway, Bridge, quarters, public rooms, five systems/capitals, cutter hangar and berth, later Reach and Palinode settings, Gate, Lark and ground terrain. Start with roughly five to ten reusable general scene splashes and approved existing backgrounds. Keep authored variants tied to a materially different screen or moment. Use UI maps and data for resource/workshop states. Avoid duplicating neutral background art for each character.
- Hand back asset ID, hash, permitted use, scene or location, crop/scale, reusable placements, alternate or retired disposition and fallback. Verify foreground and background framing, thumbnail/phone readability, and any environment requirements for the 62 later boards. Surface real high-value gaps for authoring rather than assuming a new asset for every location.

**Closes when** each required location and readable game state has approved presentation or an explicitly accepted reusable fallback, and the exact inventory has consumers in the candidate.

### GH3-16 · Character, portraits, expressions and splashes

**Owner:** Character and Enemy Art; Game binds; Story owns cue placement. **Needs:** fixed edition cast, exact scene register and existing publisher.

- Audit the full 250-seat roster and enemy identities used by the release. Verify each playable seat's menu neutral, representative look, exact dialogue outfit and any necessary bridge/operator image. Audit kept Story splash beats by exact step. Check personal and two-Uma scenes against the final authored pose, shared participant list and portrait timing. Preserve approved reuses and alternates with known consumers or intent. Retire only obsolete edition bindings.
- Confirm outfit-scoped sparse expressions, using the shipped compatible path first. Use approved whole-portrait replacements only after reader and publisher compatibility verifies original bytes and framing. A missing optional expression falls back to the approved neutral. Separate identity from image approval and avoid deploying candidate/unapproved images.
- Author only the missing required baseline looks, exact scene-driven expressions and splashes. Hand back world, seat or enemy ID, outfit, expression, hash, step and restore timing, approval receipt, resolution/crop and fallback precedence. Check an installed roster, a battle report, each conversation category, multi-splash timing and both members of a dual scene.

**Closes when** required roster, dialogue, combat and cinematic identity has approved coverage in the real renderer, with no generic blank faces on supported roster rows and no orphan required cue.

### GH3-17 · Fixed sprites and battle effects

**Owner:** Sprite Art and Game. **Needs:** approved combat base and exact edition actor and enemy appearance bindings. Independent of choice of ground class after import.

- Reuse fixed compatible combat appearances and the mechanical batch palette workflow where allowed. Map Umas, Seraine groups and named commanders, Generals and Queens that actually appear. Register facing, anchor, scale and attack, movement, reaction, damage, Rig Break and recovery states as supported. Each reclass and fitting keeps its fixed appearance with authored weapon/action effect routing.
- Check the four facings, silhouettes, attack and received hit, Back or objective effects, replay and reduced motion. Use standardized visual grammar where an approved effect suffices. Distinguish larger opponents with dimensions and poses reviewed at actual map size. Verify dense ten-Friend formations and readability before roster-wide acceptance.
- Submit one checked batch with stable IDs, approved hashes, layout and content contract, coverage and explicit alternate or fallback. Publish through the private character/sprite lane with a repeatable batch verifier. Maintain consumer mapping for the full edition.

**Closes when** every mandatory battle appearance and action effect resolves in real play through one release, with verified fallbacks for optional effects and acceptable performance. The game continues to use fixed sprites.

### GH3-18 · Private packing, art publishing and release evidence

**Owner:** Game and approved Art publisher. **Needs:** GH3-01/02 compatible readers, GH3-14 through 17 approved handbacks and exact phase/scene contracts.

- Preserve the Platform approved-art source lane. Add the edition-specific publisher/app bindings and selected private root. Check original supported bytes and hashes, expected identities, consent/splash cues, path isolation, authored topology and gameplay fingerprint. Store immutable release manifest and hashed payloads, exact source revisions and art consumption counts. An art-only release changes presentation with no chapter or gameplay state change.
- Dry-run Story and art, stage candidates, load them in the production-like owner app, and confirm complete effective in-game coverage. Ship compatible readers before selection. Keep ranked and edition pointers independent. Compare existing generations when selecting, retain prior manifests and be able to restore a reviewed one. Required art is complete when the owner can see it in the selected game.
- Record accepted inputs, dependency graph, release and code revision, bundle and save sizes, image counts, unapproved and missing art exclusions, browser or device proof and known open optional visual alternate requirements. Confirm keys and source text are private.

**Closes when** the selected candidate can be rebuilt, inspected and rolled back using captured exact revisions. Both books and immutable archive readers pass with the candidate available.


## Balance, acceptance and release

### GH3-19 · Full-route balance, simulations and practical play

**Owner:** Game. **Needs:** GH3-03 through 13 with accepted representative content. Start the harness and progress receipts as soon as the state contracts stabilize.

- Run a complete story-only path in at least two boarding/system orders. Use issued stock, minimum ship readiness, no XP grinding, no optional purchases, and both default and reclassed lineups. Trace all costs, watches, XP levels, loadout legality, armor/role actions, chapter locks and recovery. Verify one concentrated and one distributed start.
- Run a voluntary-upgrade and salvage campaign. Measure time and resource opportunity cost, useful equipment choices, distinct ship drills, better outcomes and balance bounds. Optional progression should change tactics and ease bottlenecks without turning the core game into automatic wins or a material treadmill.
- Test depleted reserves, unavailable officers, damaged cutters, power or ration shortage, Habitat backlog and insufficient role coverage. Recovery remains reachable through ordinary station or berth interaction. Follow the save all the way through Lark. Include at least two choices for Gate crew and distinct final pairs.
- Tune interaction pacing from 10 through 250 residents. Verify the first bond alone supplies the rank target, compare personal and shared visit durations, deferred invitations, no income/XP duplication, proper availability and a sustainable daily schedule. Art cues and exact motions get a separate targeted pass.
- Record fitted combat counts, condition and supplies by leg, recap after failures, turns, rank and XP gaps by seat, watch stalls and seat presence failures. Set qualitative limits before signing off. Re-run after a resource, gate or curve change. Use batch automated coverage for the whole book, interactive cases for the critical paths and a physical playthrough for experience.

**Closes when** the complete route can clear with ordinary progression, the depleted path visibly recovers, optional choices feel distinct, and each balance rule has a checked final value.

### GH3-20 · Full candidate acceptance

**Owner:** Game and owner device review. **Needs:** GH3-01 through 19 closed for release scope.

- Run a complete fresh edition from the installed iPhone identifier through Lark. Verify a previously saved ranked session, paused GH2 import where compatible and rejected duplicates, reload during a bridge order, ground action, Habitat, individual visit, selected finale pair and background resumption. Check airplane-mode resume of cached content, network recovery, save collision across two devices, safe-area operation, large text and reduced motion.
- Confirm all 50 party routes, 25 shared boardings and 250 residents. Check all 212 ground boards and all 14 bridge phases through automated or interactive acceptance as appropriate. Prove all five capitals, all six approach destinations and their 25 consumers, the five nodes, Concord and Hush with valid different pairs, and Lark plus continued access. Full browser receipts may use verified legal replays. Distinguish those from manual play.
- Prove individual and party relationships and every approved two-Uma pair. Review the major scene placements, expression/neutral and fullscreen sprite fallbacks, support bodies and exact poses on device. Confirm core asset coverage and story approval, check release size, load windows, touch and save consistency on both books. Record actual test counts and unresolved scope.
- Verify normal workflow settings, release revision, rollback pointer and reader compatibility. The owner’s physical phone acceptance happens on the fully featured edition as a selectable candidate. First app launch to the new edition default follows that sign-off.

**Closes when** every required area in the acceptance matrix passes and the full candidate is ready for the installed slot. Any missing required case stays open with a named blocker, evidence, owner and recovery path.

### GH3-21 · Installed release, selection and return-to-play

**Owner:** Game with owner sign-off. **Needs:** GH3-20.

- Use a checked PR and the normal GitHub deployment workflow. Confirm serving web and API revisions, edition route and owner scope. Verify the archived reader before changing the private edition selection. Clear proof that both books retain their own save. Hardware tests always use the actual installed app.
- Select exactly the verified edition manifest using its expected prior generation. Keep the ranked save and release available. After the selected edition passes on phone, switch the new-game default and verify new, ranked, existing edition and paused archived saves. Keep a separate, verified rollback pointer for content and default. If release health fails, restore the prior checked selection or default through the supported flow and retain each saved book.
- Record date, PR and code revision, immutable edition, Story and Art pins, test evidence, physical-device result and any post-release optional coverage. Owner sees the whole edition under the ordinary app. Dev fixture paths remain development-only.

**Closes when** a new start opens the full selected edition from the installed app, the existing ranked route and edition saves resume independently, and Lark/post-ending remain playable on the released revision.

## Acceptance matrix

Required coverage is at the live counts, for 40 parties.

| Area | Required coverage | Evidence |
| --- | --- | --- |
| Roster and early campaign | 200 unique seats, all 40 parties, all 20 two-flag boardings, 120 early boards and 40 protected civilian rescues. | Catalog audit, reachability, legal replay and real menu checkpoints. |
| Station and navigation | 200 residents, 280 cabins and 30 reserve berths, temporary overflow, both builds, actual duty/power/industry outputs, five systems and all 20 commissionable cutters. | Two system orders, visible forecasts, a depleted round trip, housing during a pending build and safe recovery. |
| Ground and class | 52 later boards, fixed cast and up to ten active Umas, all class changes, valid tools on every mandatory board, merged readiness and reward behavior. | Stock, upgraded and low-stock runs plus hands-on large battles and saved replays. |
| Bridge | 14 mandatory first clears, 20 approach consumers, one Gate, exact allocation and receipts, a legal loss and retry, two finale pair choices. | Profile validation, every bridge scenario with protected outcomes, and interactive release flows. |
| Relationships | 200 bonds, 200 nights, 40 party evenings, 600 dates and all 480 two-Uma visits. | Accepted content pins, presence, consent, friendship, deferred and reload checks, 200-seat watch balance. |
| Art | All required backgrounds/rooms, roster faces, outfits and approved cues, fixed sprites and true combat effects, scoped publish. | Byte/hash check, exact bindings, large formation playback and no unapproved or missing required consumers. |
| Installed app | Real iPhone launch, two-scope save, archive resume, normal deploy, offline fallback, conflict handling, Lark and post-ending. | Phone receipt, selected release digest, production version and rollback path. |

## Where dependencies land

- **Available to begin now:** branch reconciliation, mixed pack graph, normal owner app and save, residence and watches, management spaces, reclassing, progression contracts, ground board authoring, bridge adapter, map and fleet work, artifact discovery and validation harnesses. NE3-R supplies all accepted later ground briefs.
- **Awaiting handback for final integration:** NE4, the bridge cues, the approved two-Uma register and scenes, and final approved art for missing required consumers. Start integration code against contract-shaped fixtures and replace them with exact approved data in the real candidate. Optional art variants are tracked separately from required player visibility.
- **Owner participation:** review any requested change to enemy encounter identity or campaign scope, provide or confirm desired two-Uma authoring coverage via Ranker and Story, and perform physical iPhone acceptance once the full candidate is available. Existing scope and methods are sufficient to open the implementation sequence.

## Reconciliation with previous packets

| Previous work | Current place |
| --- | --- |
| GH1 and GH2 frame and full Act I | GH3-01/02 reuse and re-verify them. The preview is historical evidence through Act I. |
| GH3 housing and Engineering | GH3-03/04 bring the separate proof into the full authored save. GH3-05/06 extend the management systems and exact routes. |
| GH3 installed rollout note | Its app, private save, publishing and rollback mechanisms carry into GH3-02 and GH3-18 to 21. The Act I-only owner milestone is superseded. |
| GH3-SC1 through SC5 | GH3-09 executes them as active nested bridge packets, coordinated with GH3-06, 10, 14 and 19. |
| Old ranked CY production, rehabilitation and recruited Lieutenant returns | Reference implementations and ranked-book support. Edition packages use the accepted all-Uma cast and content graph. |
| Previous dynamic equipment art and simulator lane | Fixed sprite appearances and normal campaign entry points are the edition deliverable. Developer checks and fixtures serve verification. |
