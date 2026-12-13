# Edition progression · Four pillars

Use the [visual progression atlas](previews/edition-progression.html) for roster and berth charts, act gates, the individual journey and the release state of each loop. The [edition design](campaign-edition.md) is the entry point. This page combines verified GH2 play, separate Homestretch branch evidence, Story-accepted rules and proposed targets for systems still in development.

## Roster and gates

| Checkpoint | Party or pair scope | People and capacity |
| --- | --- | --- |
| New game and Prologue | Five systems, ten parties per system, five equals per party. Choose any member. Five errands precede each reunion. | 250 playable seats visible in the edition. Zero boarded. A chapter plays from one member’s perspective. |
| Act I | 50 parties, three ground missions each. Two sister parties finish before one shared boarding. | Five people per ground formation. Each resolved boarding adds ten Umas and two completed party flags. |
| Act II | Five local pairs board before their capital. An individual ship chapter exists for each party. | Up to 50 local residents per system. Capital sorties and ground battles use ten local Leaders. With all five capitals ready, all 25 pairs and 250 Umas are aboard. |
| Act III | Common Gate, five Reach channels serving 15 pairs, one Palinode approach serving ten pairs. Each pair still has its own route. | 25 potential pair cutters. Ten people on each manifest, four assigned to the bridge when that cutter flies a sortie. All ten deploy on the ground. |
| Act IV | Each Queen node waits for the five homecomings in its system. All nodes open Concord, then Hush, then Lark. | A player-selected pair of ten handles Concord. A separate selection of ten handles Hush. The same pair flies and fights within one chapter. |

Boarding is incremental. If all five initial boardings happen in one system it has all 50 residents needed for its capital. Five boardings spread across different systems give the same total population and a different capital readiness state. A person remaining in a reserve berth or awaiting a cabin counts as aboard. Status and availability for a task must be computed from actual presence.

## Relationships

- **Origin and party.** 250 Home chapters, 250 Errands and 50 reunions. A Home visit branches once before the closing scene. The five grow from old friends into a deployed party.
- **Aboard and bonds.** 50 party ship chapters and 250 individual bonds in accepted NE3-R. Each bond follows its party’s ship chapter. The Captain can build trust or pursue romance through authored choices. Duty performance, bridge assignment and amount of gear do not grant consent.
- **Nights and shared evenings.** NE4 scopes 250 personal nights and 50 evenings. The planned registry links the night to its own bond and a party evening to its five personal night chapters. An authored friendship route preserves completion. Deferred visits and personal boundaries leave combat gates available.
- **Scheduling target.** Use the same three watches as Engineering. Free time is for low-cost conversations and Night for eligible longer visits. Show presence and booked/reschedulable visits. Existing calendar and action-economy code is a starting point. Night slots, cadence, rapport thresholds and rewards need edition balance over 250 people, with no upkeep grind required to preserve an already agreed relationship. Never conflate rapport with consent.
- **Status.** Prologue playable in GH2. NE3-R bond Story accepted. NE4 cues and the edition-specific scheduler need an integration receipt.

### Relationship ranks and two-person visits

NE3-R gives +10 rapport on each chosen bond response. A first bond has three or four choices. GH2 does not yet apply an edition relationship rank ladder or schedule NE4 nights. Uma-Farm opens nights after marriage and gates duo visits behind True Love for both spouses. The edition should start that loop earlier in Act II.

Proposed first tuning pass uses rapport ranks 0–4 at 0, 30, 60, 100 and 150. A boarded Uma who finishes her party’s ship chapter and her personal bond can reach the first visit at rank 1, if present for the Night watch. Check scene consent separately. Approved first-clear scene choices and ordinary contacts are rapport sources. Replaying, deferring and advancing a watch leave earned rapport intact. Separate the romantic relationship choice from rank so the friendship path can reach the same rapport milestones.

NE4 scopes 250 personal nights and 50 party evenings. A dedicated Captain plus two Uma visit is a separate proposed feature. Ranker relationship picks can nominate candidates, including across parties. Require a Story-authored pair entry, two eligible participants who have each completed their first visit, and each person’s agreement. Start tuning at rank 2 for both. A logistical sister pair supplies ten expedition seats. A relationship pair supplies two named participants for a visit. The runtime needs both records and each two-person visit needs its own approved cues.

## Ship and planet management

- **Quarters.** A Habitat is a residential wing installed on Homestretch. Its cabins and long-term assignments stay on the station. A cutter carries its manifest away for the operation with its own temporary berths and supplies. Core 20 private cabins, 30 reserve berths. Complete Habitat A for +100 private cabins, 18 Ship Alloy and two watches. Complete Habitat B for +160, 55 Alloy and five watches after A. The first boarding pays 18 commissioning plus 12 supplies. Each later boarding adds 12 once. Both projects are affordable at the fifth boarding. That still requires scheduling the build watches.
- **Capacity.** 25 boardings bring 250 Umas. Both habitats yield 280 cabin slots, leaving 30 spare private cabins. In the core alone, 250 people can board, with 20 private assignments, 30 reserve berths and 200 waiting. Habitat A alone gives 120, 30 and 100 at the same population. Opening new private rooms promotes reserve residents before waiting, maintaining valid existing assignments.
- **Station calendar and economy.** Duty, Free and Night are already the Engineering clock. Reuse duty assignments, production, supply planning, reactor priorities, fabrication, mining, recovery and cargo transfers from the ranked foundations with edition actor and ship identities. Broader station projects need explicit gates, costs and outputs in the edition. Keep important actions reachable after low stock and show when a disabled service reduces output.
- **Vessels.** 1 shared early operational cutter, then up to 25 pair cutters. Pair charter and yard are proposed after the reveal and both ship chapters. Two commissioning berths, two watches per baseline hull. Show build forecast, hull, fuel, rations, dock, assignment, departure and return reserve. Supported missions travel with the selected cutter. Homestretch remains the logistics base.
- **Status.** Housing and Habitats A/B are tested on the Homestretch branch. Capital gates and the expedition route order are accepted Story. Production, expanded Engineering, cutter and budget rules need edition verification. Secure custody and rehabilitation rooms belong to the ranked book's route.

## Ship combat

**Designed for the edition, pending runtime.** Reuse Pilot, Shields, Gunnery and Engineering, the six bridge orders, confirmed outcomes and the cutter logistics. The [14-sortie register](edition-ship-sorties.json) gives the routes and launch budgets. A cutter uses four distinct station holders from its ten. The five Act II sorties draw from that capital’s Leaders. The seven in Act III use the cutter that clears the Gate or approach for matching routes. Concord and Hush each use the chapter’s selected pair. Protect the named civilian or transport objective, hold or disable an emitter and force withdrawal, then report the precise progression effect.

### Vessel and fighter boundaries

The current edition route gives each party five Umas on the ground in Act I. The Act II shared cutter carries ten local Leaders with four active bridge stations. After the reveal, up to 25 sister-pair cutters each carry ten. A closer five-person watch in a cutter scene can use the four officers plus one support Uma without changing the ten-person mission manifest. As an optional later feature, a genuinely five-seat cutter would need its own route, costs and validation. The 14 mandatory sorties are on the shared and sister-pair cutters.

The current command engine models fighters through Intercept and Strike. Pilot proficiency affects the fighter action. An authored pilot cut-in can make the role visible using the frozen manifest. Separate pilot deployment or direct fighter flight would be an additional game mode.

## Ground tactics and an individual Uma

| Stage | Individual progress | Combat and equipment |
| --- | --- | --- |
| Home and Errand | Learn her story and role through two chapters. Complete all five errands to reunite. | Prologue has zero battles. Equipped combat role is independent of the Leader star. |
| Party Act I | Take her fixed seat in three operations, then board with the sister party. | The default GH2 formation has Vanguard, Striker, Gunner, Netrunner and Medic. Acts open on the five fixed crew with a legal baseline fitting. GH2 verifies all 150 boards. |
| Aboard | Gives access to her duties, private/reserve/waiting status and her bond after the party’s ship chapter. | If she is her party’s Leader, she can take part in her home capital’s special roster. Other seats keep their readiness and expedition places. Bridge defaults follow jobs, not rank. |
| Expedition | Her roster record travels with her vessel and brings her back on homecoming. | All ten deploy. Use the ranked equipment, armor and progression rules as a starting point. Every mandatory route needs earned or issued crew-wide baseline gear even with a lightly trained pair. |
| Finale and Lark | A chosen pair may fly and fight. Every party’s route and relationships keep their own records. | A selected pair's bridge and ground deployment use the same ten. Calibration target is legal no-grind wins in story-only runs, with upgrades supplying tactical options. |

The edition has **150 verified Act I ground boards** and **62 later registered ground battles** to build and accept. The new bridge design adds **14 separate bridge phases**. The resulting 226 combat operations describe the planned complete route. Exact XP thresholds, Laser and armor progression, practice allowances and iPhone battle balance require a full edition pass. Save XP, drills, role, assignments, unlocks, loadout, gear sources and next threshold on the same seat profile. Keep fixed sprite appearances.

### Reclassing, deployment size and experience

All Umas can reclass as a direction for the edition. Each party keeps its five Story seats. It starts with one example of each ground class, and the player can change any member’s active class between operations. Keep Story identity, class and ship job separate. Show missing role coverage before deployment, keep an issued preset available, and validate any real objective tool. GH2 currently deploys the issued role and does not have the full edition class picker.

The old recruitable Lieutenant category is retired. The accepted edition still names one hostile Seraine lieutenant in each Act I finale and brings those enemies back in Act III. These are enemy story and encounter slots. A player-facing enemy rank rename can keep the original encounter and Story IDs if the character and outcome stay the same. Removing those actual adversaries would require a revised Story plan for the third party mission and expedition return encounters.

Keep **ten active friendly units** as the edition ceiling. Act I fields five. The capitals and major expeditions field ten where authored. The supported ground maps currently run through 14 × 14 tiles. Larger battles should get distinct objectives, routes and enemy threats. They still use up to ten active friendly seats.

Proposed XP balance follows first clears. Solo Home and Errand are story and rapport chapters. Act I awards ground XP to all five deployed members, with equal credit for support roles. Later awarded ground XP follows the deployed formation. Bridge orders use their own training and drill progression. Set a minimum readiness floor for Story-mandated late formations when the player reaches them. Repeats can be useful for tactics practice and bounded salvage, and the campaign XP economy needs no repeatable XP farm. The ranked 75 XP award would put a party member at 225 XP after all three Act I missions. Use that as a calibration point for the edition’s curve.

## What has passed play validation

| Status | Evidence |
| --- | --- |
| GH2 preview | 725 authored chapters for all 50 parties, all 150 ground boards replayed legally, protected civilians in all 50 Collar rescues, and progress through the 25 boardings. |
| GH3 branch | Housing and both Habitat builds verified with 250 seats via frame and 50 via authored NE1. GH2 and GH3 still need to run together before installed app access. |
| Story accepted | 395 NE3-R chapters ready for real-game integration. The accepted spine totals 1,120 chapters. |
| Planned | NE4 300 relationship chapters, expanded station systems, individual combat progression, 14 sortie integration, later-act encounter acceptance, art linkage and the full installed iPhone pass. |
