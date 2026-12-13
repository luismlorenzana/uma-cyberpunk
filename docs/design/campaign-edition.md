# Uma Cyberpunk campaign edition

**Status on December 13, 2026.** The four pillars still define Uma Cyberpunk. The edition changes how the player reaches them. The opening follows fixed parties across their home systems. Relationships, station management and the larger formations come into focus after boarding. Ground tactics drives Act I. Ship combat has 14 designed sorties across Acts II–IV.

- [Edition design handbook](previews/edition-handbook.html) is the full reference. Read [Relationships](previews/edition-relationships.html), [Ship and planet management](previews/edition-station-management.html), [Ship combat](previews/edition-bridge-doctrine.html), [Ground tactics](previews/edition-ground-tactics.html), [Character progression](previews/edition-character-progression.html), and [Production and release](previews/edition-production.html).
- [Visual campaign guide](previews/campaign-edition.html) shows the play path, the evidence for each milestone and the order of delivery.
- [Mechanics change audit](previews/edition-mechanics.html) compares 30 player-facing mechanics with the ranked campaign. It counts 13 adaptations, 9 replacements, 4 additions and 4 retained mechanics. These are an editorial set of gameplay contracts. The counts do not measure code changes, tasks or completion.
- [Progression atlas](previews/edition-progression.html) shows the full roster, housing, station, character, relationship and combat progression.
- [Ship combat](previews/edition-ship-combat.html) shows the 14 sorties, four bridge roles, budgets and unlocks.
- [Ranked campaign manual](../game/campaign.md) describes the game in the installed app today.

## The game the player opens

| Game line | State | Evidence |
| --- | --- | --- |
| Ranked campaign | The current Home Screen app opens the ranked four-act book. Its First Watch, recruitment, Generals, Lieutenant returns and mixed expedition crews are this book's mechanics. | [Ranked roster release record](../handoff/ranked-roster-roadmap.md#release-verification) |
| GH2 edition | The private edition preview has the full Prologue and Act I for all 50 parties, 725 chapters and 150 boards, through 25 sister-party boardings. | [Act I integration](../technical/edition-wave-one.md), [PR 121](https://github.com/luismlorenzana/uma-cyberpunk/pull/121) |
| GH3 Homestretch foundation | A separate branch verifies boarding, Quarters and the two Habitat projects. The full-roster housing proof used the frame for 250 and the authored NE1 build for 50. | [Housing PR 120](https://github.com/luismlorenzana/uma-cyberpunk/pull/120), [Engineering PR 122](https://github.com/luismlorenzana/uma-cyberpunk/pull/122) |
| GH3 later acts | NE3-R is Story-accepted. Its 395 chapters bring the accepted spine to 1,120. The game still has 62 registered later battles to build and verify, alongside the new chapter gates and station, relationship and expedition systems. | Accepted private NE3-R snapshot and edition plan register |
| NE4 nights | The Story packet scopes 250 Captain nights and 50 party evenings. Review, integration and final presentation are pending. | Private NE4 Story packet |

## The edition play path

| Stage | What the player does | Progression gate |
| --- | --- | --- |
| Prologue | Pick a system, party and member. Play her Home choice and Errand. The five reunite after all five errands. | Five errands unlock that party's reunion. |
| Act I | Play the party's First Strike, free the Collared civilian and face the named lieutenant. All five party members take their seats. | Both sister parties finish their routes before their one boarding. The Captain responds before both aboard flags commit. |
| Act II | Run Homestretch. Meet the 50 parties and play 250 individual bonds. Each capital fields the ten local party Leaders. | Each capital needs its five local sister pairs aboard. The common reveal needs all five capital settlements. |
| Act III | Send each of the 25 sister pairs aboard its cutter. The ten Umas deploy together on its route and then come home. | The reveal and one Gate sortie open shared crossing. Each pair finishes both ship chapters and uses a cleared destination approach before its Reach, General fight and homecoming. |
| Act IV | Resolve five Queen nodes, then Concord, Hush and the soft ending at Lark. | Each node waits for its five local homecomings. For each of the two final battles the player picks one sister pair, with the first boarded pair as the default. |

Every playable seat is an Uma. Each party has five equal members and one Leader star. The star sets the narrative focus. It grants no combat bonus. Accepted Story uses Generals and lieutenants as hostile Seraine ranks. The old recruitable Lieutenant category is retired. The starting five-class mix is a preset. Full reclassing between operations is the edition direction. The battle register has 5 capital, 50 expedition and 7 finale battles for Acts II–IV. Their chapter slots and objectives come from Story. The game sets their boards, deployment, opponents and presentation.

## The four pillars

| Pillar | Edition commitment | State |
| --- | --- | --- |
| Relationships | Origins and friendship set up the party. The Captain's consent-based relationship loop continues through individual bonds and nights, plus party evenings. | Origins and reunions are playable. Bonds are accepted in Story. Night scheduling, gates and cues still need game acceptance. |
| Ship and planet management | Bring sister parties aboard, house and staff 250 residents, build rooms, run the station, open capitals and prepare cutters. | Cabin assignment and Habitat construction have separate branch proof. Duty, production, power, navigation and cutter budgets need edition integration and balance. |
| Ship combat | Carry the bridge engine into edition sorties with defined stations, costs and outcomes. | The [edition ship-combat design](edition-ship-combat.md) assigns 5 capital sorties, 7 Gate and approach sorties, and 2 finale sorties. The existing reducer has passed starting profile checks. Edition save, client and Story integration are pending. |
| Ground tactics | Reuse the tactics engine for fixed squads, civilian objectives, named enemies and later ten-seat boards. | All 150 Act I boards passed engine replays. The 62 later boards need edition acceptance. |

## Bring the edition into the installed app

1. **Join the verified builds.** Combine the full GH2 Act I with GH3 housing and Engineering. Resolve campaign selection before loading a save. Add an owner-authenticated edition content and save path with revision checks and archived release access.
2. **Verify the installed selectable edition.** Open the edition and the ranked book in the same iPhone app. Verify first launch, pause and resume, both boarding flags, a Habitat build, offline use for already loaded content, a second device and failure recovery.
3. **Finish Acts II–IV in the same edition save.** Import NE3-R, wire the ship and bond chapters, build the 62 battles, bind story-aware art, run the progression gates and tune systems across the full route. Integrate the defined ship-combat phases alongside those chapters. Check dense ten-seat battles and foreground/background app transitions.
4. **Make the edition the new-game default after acceptance.** Confirm both campaign saves open in their own books. Apply NE4 as a content update after Story approval and game acceptance. Check availability, consent, and art timing in the game. Use the approved art pipeline, keeping character art and Story in private release inputs.

The older roadmap and manuals remain the rules and evidence for the ranked book. Start with this page for edition design and development priorities.
