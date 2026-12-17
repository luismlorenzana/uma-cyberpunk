# Campaign Edition relationship rework

December 17, 2026. This is the relationship design for the 40-party, 200-crew re-cut. Homestretch is the common home for **crew life** and **Operations**. One Campaign Edition save holds both.

## Where the split lands

| Player action | What moves | What crosses the boundary |
| --- | --- | --- |
| Accept a visit, have a conversation, book a date, advance the Captain’s calendar | The relationship action budget, schedule, and scene history | A consented milestone or completed visit can provide optional readiness at the next deployment. |
| Travel, fly a sortie, fight on the ground, take a chapter outcome | Operational watches where needed, supplies, injuries, route progression | A receipt can make a specific reaction, invitation or debrief available in crew life. |
| Fabricate gear, commission a cutter, install a Habitat | Operational watches and station services | Housing and actual crew presence inform visit availability. |
| Switch screens, resume a checkpoint, replay a memory | Navigation and playback | No action, time, rapport, gift, resource or combat reward is applied. |

The calendar owns the date and the social phases. Engineering still needs elapsed operational watches for construction, recovery, production, travel and upkeep. Operations display those watches as durations or countdowns. Moving either clock leaves the other alone. Deployment can make a person temporarily unavailable, including when the Captain’s clock is frozen. An appointment can be moved when that happens. Crew life and combat resume independently from their saved checkpoints.

The game checks mandatory Operations against Story, deployment, logistics and battle outcomes. Romance, calendar dates, minimum relationship ranks and bonuses never gate a required battle, capital, expedition or ending. Birthday or anniversary opportunities can recur or be rescheduled. Relationships have no inactivity decay. Once a social scene starts, it holds its own participants and can pause at a stable checkpoint.

## What the Farm intake supports

| Farm reference | Cyberpunk use |
| --- | --- |
| Valley and Adventure share the app and save. Valley days stay unchanged through a full Adventure. | Keep the same separation inside Homestretch. Chapter time and military logistics can move while the Captain's schedule stays put. |
| Calendar agenda, day faces, ready events, birthdays, appointments and relationship links with one eligibility rule each. | Today's watch, next available dates, paused and missed appointments, ready chapter milestones, and direct routes from the Crew Book. Compute availability once for every entry point. |
| Daily seeded greetings and small talk use place, time, personality, current stage, and occasion tags. | Use systems, rooms, military watches, known crew, unlocked scenes and existing tastes. Select stable authored lines per profile and social day. Reopening the message log never pays again. |
| Point bars bank earnings, then an event advances the relationship. Confession, proposal and wedding are decisions with their own transitions. | Keep points and mutual agreement separately. Earn readiness by talking and spending time together. Use agreed Cyberpunk milestone scenes to confirm paths. |
| Uma Book has relationship, scene collections, discoveries, milestones and replay receipts. | Crew Book keeps Overview, Bond, Visits, Memories and Readiness. Use crew portraits, party and system filters, scene progress, likes and an action to open the current booking. |
| Duo visits check both participants and record both decisions. | Continue using the edition's approved 410 visits. Keep the individual gates and both consent choices. Party evenings remain their separate five-person route. |
| Farm uses farming actions, crops, seasons, gifts, spouse privileges and furniture. | Reuse the scheduling and conversation patterns. Translate content into ship life through authored Cyberpunk visits, occasions and discoveries. |

Farm game reference is commit `31eb88b5aedcbf87564b5d38cfad18a7464ed4a0`. Farm Adventure's split and encounter snapshot design are documented at `afafcb2da2e7fc495b42cb8596b8cc65104546cb`. The Farm runner handles an authored vocabulary and presentation tied to its save. Cyberpunk's existing player already has nested choices, Captain tones, subtitles, dialogue history, illustrations, expressions, timed portrait and splash cues, and a recorded scene cursor. Extend that player once with a Cyberpunk adapter for the Farm conversational features. Keep local code and tests pinned to a source revision if anything is ported. [Farm relationship ladder](https://github.com/luismlorenzana/uma-farm/blob/31eb88b5aedcbf87564b5d38cfad18a7464ed4a0/packages/domain/src/romance/ladder.ts) · [Farm talk selection](https://github.com/luismlorenzana/uma-farm/blob/31eb88b5aedcbf87564b5d38cfad18a7464ed4a0/packages/domain/src/romance/talk.ts) · [Farm books](https://github.com/luismlorenzana/uma-farm/blob/31eb88b5aedcbf87564b5d38cfad18a7464ed4a0/packages/domain/src/library/books.ts) · [Farm Adventure design](https://github.com/luismlorenzana/uma-farm/blob/afafcb2da2e7fc495b42cb8596b8cc65104546cb/docs/design/farm-adventure-spec.md)

## Player loop and proposed balance

1. First Days Aboard and Meet the Captain establish the relationship. Complete the personal bond and reach the existing rank 1 threshold of 30 to keep the first night accessible early in Act II. The first visit offers whatever the scene and roster eligibility allow.
2. The calendar shows today's availability, future bookings, pause and resume, and the consequence before skipping a reservation. The current Night allowance is two brief check-ins or one longer visit. Tune additional short conversations in Free separately so the Captain can rotate through the roster without competing with every night's appointment.
3. Shipboard context changes greetings and activity options. Talks, optional gifts and visits provide visible progress. Relationship points can bank at a full bar. One first-clear, authored milestone crosses the bar. Settle the scene once. Disclose what gets spent before a visit, and keep the chosen record across reload.
4. The friendship path can advance to an equally useful high-trust bond. Romance requires an authored mutual decision. True Love requires a separate authored commitment after shared history. A friend-only record has no romantic route or duo eligibility. Adult-canon follows the authored eligibility of the registered persona. A decline changes only the outcome of the relevant invitation.
5. The Crew Book records route status and the next scene or calendar action. Memories replay the exact choice branch with costumes and cuts pinned to the release where played. A history replay never sets flags or consumes time. Use release and step/option IDs to protect replay as newer chapters land.

Design the first playtest around a focused relationship, rotation through one ten-person crew, and steady coverage at 200 seats. Avoid a per-crew daily upkeep quota or a single favorite becoming the efficient choice for every outing. Gifts and favorite topics should reward discovery once the authoring set exists. No new spouse, wedding or date requirement is assumed for night access.

## Combat handoff

Start with two small, independently explained effects. Values are tuning targets.

| Source | Ground | Bridge |
| --- | --- | --- |
| Confirmed True Love, or equivalent authored high-trust milestone | +1 starting Core protection for the affected deployed unit, folded into the initial battle input. | +1 initial shield to one section, according to the eligible assigned officer's station. Cap this shared effect at one officer per sortie. |
| An authored night that ends in staying together, followed by an appropriate morning | A temporary +1 starting Charge for that actor's next qualifying ground deployment, up to the normal cap. | The next sortie with that actor assigned grants +1 initial reserve shield to the opposite section from the permanent bonus, with a shared cap of one. |

Use a single rest receipt per character and qualify it per deployment lane. Stays grant the receipt after completion and keep the stronger existing receipt if there is one. The receipt can be used once on ground and once at a bridge station, expires after the next social cycle, and persists while Operations advances. Retry and reload of a paid encounter reuse its frozen bonuses. Withdrawing spends that attempt. A new launch checks readiness for its newly assigned crew. An unlaunched fitting change spends nothing. Consume eligibility at successful launch after cost and presence validation. No affection is spent. No bonus comes from an absent person, an unassigned passenger, or a scene that does not actually award rest. Display the source and amount at preparation and at results. Bridge benefits never change the objective, progression rule or personnel requirements.

Balance baseline, a few eligible crew, and a fully eligible formation across five-, eight- and ten-seat boards and all 14 sorties. Check enemy threat, objective and recovery behavior with normal, low-stock and upgraded routes. If eligible bonuses trivialize a mission, reform the bonus and keep the baseline route viable.

## Delivery and acceptance

| Packet | Game implementation | Story and Art handback |
| --- | --- | --- |
| Calendar and directory | **Implemented.** Separate relationship time in the edition save. Keep prior bookings, Night usage and operational timers. Add a Crew Book with search, tastes, rank and progress, personal and party nights, approved duo entry points, and a seven-night booking window. | Uses existing private roster, chapter IDs and portraits. |
| Conversation and day agenda | **Implemented.** Contextual talk pools, two short Free contacts, the Night action budget, a conversation agenda, and resumable dialogue through the existing player. | Stable scene and option IDs, speakers, context tags, preferred fallback, tone and effects. Exact expression, outfit and cut cue steps only when the beat calls for them. |
| Relationship and Memory | **Implemented.** Banked rapport, gated agreement, deep trust, romance and True Love, completed-visit receipts, milestone views, and read-only branch replay from the recorded release. | Per profile and stage, nominate carried bond/visit scenes or new milestones. Provide consent and decline/retry paths, confirm friendship equivalents, and describe True Love eligibility. Review all 40 parties and all 410 approved duo routes. |
| Readiness | **Implemented.** Ground and bridge readiness previews and frozen inputs, one-use rest per lane, and authored follow-up eligibility via existing campaign chapter receipts. | Identify the exact stay and morning that earn readiness. Hand back an explicit outcome and approved optional post-operation hooks. |
| Integration | Validate reachability and receipt integrity across the 200 roster, all caps and formation types, early starts, late expeditions, a calendar left idle through Act IV, and a relationship-focused run with operations paused. Verify both phone layouts and the installed edition at release. | Confirm content pins and staging for all changed routes. Existing campaign visuals are fallback coverage. |

Sync one edition save envelope. Keep the 40-party reset from GH6. For a pre-split save in that scope, initialize the calendar at its saved operational watch so appointments keep their meaning. Read prior scope and legacy scene pins as before. The feature branch uses the real edition runtime with the GH6 test pack until accepted Story is available.

### Calendar proof

Using the local GH6 fixture, Chrome at 667 × 375 and 844 × 390 opened the Crew Book, found a friend-only resident, showed their rapport and next rank, and booked a night. An Engineering tick preserved the booking. Advancing the Captain’s calendar preserved Engineering state. Moving to a specific night and back, rebooking a missed night and reloading all preserved the intended date. This leaves the owned installed release on its current campaign.

## Current Story integration

The [private Story handoff](../handoff/tasks/edition-relationship-story.md) describes the executable binding contract. The importer checks approval, the campaign revision, exact chapter bytes, mutual-choice flags, and the stay and morning markers. Imported social chapters remain optional and do not change the base chapter count or either Story pin. The positioned expression and splash lane can target the new chapters.

A complete local fixture selects release `gh6-relationship-fixture-r2-20261217`. It covers 200 separate profiles, 980 conversation and milestone activities, 200 rest bindings, and the same 410 approved-shape duet entries. The actual re-cut still awaits Story acceptance. The fixture demonstrates gameplay and provides the contract for the Story delivery.

### Relationship and deployment proof

- The fixture base Story pin is `ceb84c6c5f675b3b5d92ec29b2e7b7a8264595bb0015aefc4e5d772c401d60b5`. The relationship register pin is `e6c41d968e0e1ad2966b68c2eb554876f567b4dbccf30552333140edb769f774`.
- At 667 × 375, Chrome played a contextual talk, paused and resumed it after reload, replayed its recorded choice without changing the save, and took a declined milestone through a later acceptance. The approved-shape morning awarded rest and True Love opened after the personal Night Visit.
- At 844 × 390, Chrome flew and won an eight-Leader capital sortie with the assigned officer's starting shields, then launched the ground battle. Each deployment spent only its own rest allowance. Neither operation moved the Captain’s calendar.
- Automated preparation and replay covered all 172 ground boards with five, eight and ten seats, plus all 14 bridge sorties. The fixture also serialized and reloaded 1,870 sample memory receipts within the edition backup size limit. The tests establish the modifiers and save behavior. They leave difficulty tuning and physical iPhone review for the accepted authored release.
