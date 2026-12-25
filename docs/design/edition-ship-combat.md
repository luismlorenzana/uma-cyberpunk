# Edition ship combat

The Homestretch is the base of operations. The player fights from a cutter. The edition reuses the ranked campaign’s four bridge stations, six orders, allocation, replay, cinematics and cutter logistics. The **14 mandatory sorties** below give ship combat a progression role in Acts II–IV. The Prologue and Act I stay as shipped in GH2.

This is the edition design for implementation. The 62 accepted later ground encounters and the 1,120 accepted Story chapters keep their IDs, casts and completion rules. The bridge sorties add game phases at existing chapter boundaries. Story supplies short approach and result cues.

## The campaign route

| Act | Bridge objectives | How the player reaches ground |
| --- | --- | --- |
| II | Five convoy, rescue or insertion operations from the shared cutter, one per capital | The ten local Leaders make up the sortie manifest. Victory opens that capital’s ground deployment. The subsequent ground battle and settlement still own liberation. |
| III | One Gate escort, five Reach approaches and one shared Palinode corridor from nominated expedition cutters | Clear the common Gate once. Clear each of the six destination approaches once. The win is a shared route clearance. Every sister pair still completes its own two ship chapters, Reach, General operation and homecoming. |
| IV | Concord civilian passage and Hush insertion support | The player locks a pair for each chapter. That pair flies the approach and takes the ten ground seats. The Concord ground outcome opens Hush. The Hush ground outcome opens Lark. |

- **Act II.** All five local pairs must board before the system’s capital sortie. All ten local Leaders are the shared cutter’s eligible roster for it. Four bridge stations use four officers. Six crew serve on standby and all ten deploy on the ground. Completing the five capital settlements opens the accepted reveal.
- **Act III Gate.** After the reveal, any commissioned sister pair with both ship chapters complete can fly it. A won and settled sortie clears the Gate phase for the existing crossing chapter. Finish that chapter to grant shared Gate use. Nomination has no continuing ownership over the Gate.
- **Act III approaches.** After the common crossing, any ready pair among a system’s first three can clear its Reach. Any ready pair among the two Halcyon-bound pairs in each system can clear Palinode for those ten pairs. Open clearance persists if the ship sails home. A pair with its own ship chapters still pending can use a cleared approach only when its own requirements are met. The optional replay UI never pays stock, completes a route or grants campaign rewards.
- **Act IV.** Each Queen node still needs its own system’s five homecomings. Concord needs all five nodes. Hush needs Concord’s ground result. Each of those two chapters has its own pair selection. Offer the first boarded pair as default if ready, then the first ready pair in boarding order. Hold the chosen formation from bridge launch to that chapter’s ground result. Confirm the change before any different pair can restart a lost or abandoned chapter. A settled bridge phase keeps the chosen pair through the ground outcome. Crew recovery must remain available for that same pair.

[Exact sortie register](edition-ship-sorties.json) defines the 14 IDs, protected objectives, reducer profiles, proposed launch costs and the outcome for each sortie. [Ship-combat visual](previews/edition-ship-combat.html) shows the same routes.

## Fleet and bridge crews

| Vessel | Seats | Use |
| --- | ---: | --- |
| Homestretch | Up to 250 named residents | Engineering, stores, crew, repairs and launch support |
| Shared cutter | 10 mission seats | One commissioned hull for the five Act II operations. Pull the ten local Leaders from the current capital’s ten parties. Only those ten can staff it. |
| Sister-pair cutter | 10 permanent seats | One chartered hull per sister pair, up to 25. Both five-seat parties form its manifest. Seat eligibility stays with that pair for Act III and the finale. |

Each occupied station needs a distinct, eligible Uma from the active manifest. Captain issues orders. On a sister-pair cutter, the first party's Navigator pilots and its Mechanic handles Shields. The sister party's Gunner handles Gunnery and its Engineer handles Engineering. Pilot and Gunnery deliberately draw from different parties because Gunner is also the Navigator job. Use the counterpart in the other party as first alternate when free, then the first eligible unused seat in party and seat order. For a capital, sort the ten Leader seats by party, fill matching jobs first, then fill by order with an eligible unused seat. A player can replace any default with another present member of the ten. Show both defaults and proficiency before confirming. Role match earns one drill, with at most one earned drill on top within the existing two-drill cap. Baseline missions must be winnable at zero drills.

A member cannot fill two stations, be ashore, crew another underway cutter or serve on a concurrent route. Training and renown are not mandatory. The Leader star has no combat bonus. For a needed mission, make crew recall and resupply visible and reversible at a safe berth. A locked ground formation prevents an incompatible reassignment until the linked operation resolves or is abandoned before its bridge phase settles.

## Earn, plan, launch, resolve

1. **Prepare.** Check the exact Story gate, vessel, objective, crew, shortfall and round-trip reserve. Unlock the shared cutter with the first ready capital and its baseline fitting. After the reveal, a pair with both ship chapters complete can commission its baseline cutter from the yard before fighting the Gate. Use the ranked baseline of two concurrent commissioning berths and two watches per hull as the initial edition target. Critical-path hulls and required provisioning are budgeted by progression. Upgrades and salvage are optional.
2. **Launch.** Debit the exact vessel once, leaving a separate return reserve. Baseline departures require hull integrity 8, three reactor pips and four crew. Reserve at least one fuel per active voyage for the safe-berth return, increased to the actual emergency leg’s cost when higher. Keep that stock distinct from sortie stock. Forecast planned outbound and return travel separately, with one receipt for each leg taken. Command charges in the register sum to 18 fuel and 21 provisions across 14 first attempts, exclusive of travel. Track balances per vessel. At a safe berth, target relief to the next mandatory leg or repair to the integrity floor. Track one restricted stock reservation per vessel and pending leg or phase, capped at the current deficit. Release unused relief on settlement or abandon. It cannot be spent on unrelated operations.
3. **Fight.** Use the existing fore/aft threat and carrier model. Allocate power to shields, guns and fighters. Evade, Brace, Fire, Intercept, Strike and Reroute stay available. A hold requires the cutter and objective to survive the threat queue, or the opposing ship withdraws first. An emitter encounter requires both the emitter offline and the enemy at withdrawal. Guns target Act II and III emitters. Fighter strikes target the two Act IV emitters. Read the next threat and exact win condition on the bridge.
4. **Settle.** Record a won sortie once for that phase and ship. The victorious attempt commits remaining hull and one watch. Show vessel state, protected objective integrity, and the precise next unlock. A loss does not grant flags, pay rewards, advance the campaign or charge a second set of costs on Retry. Retry replays from the original paid snapshot. The player can withdraw to the safe berth with the reserved return leg and no win. An armed attempt cannot be used to stockpile relief, farm money or farm actions. Confirm the explicit abandon path, persist any committed costs and damage only once, and allow emergency repair and re-entry if the mission is still required.

**Cinematics.** Show actual officers, allocation, shields, intercepted craft, confirmed damage and objective result. Use neutral or named text fallback when approved art is missing. Zero enemy hull means withdrawal. Civilians remain the protected objective. Bridge victory never kills a named opponent, resolves a Collar, awards ground victory or changes a Story relationship. Story flags stay with their chapters. The bridge receipt alone opens the associated transition.

## Acceptance targets

- Win each of the 14 battles using a baseline legal crew, reactor three and integrity eight. Use the JSON values as the first tuning pass. Record alternate legal wins, at least one legal loss per profile, retry and safe-berth recovery.
- Start each of the five Act II sorties with its actual Leader manifest. Fly the Gate with two different pair choices in separate saves. Open all six approaches and verify that every one of the 25 pairs sees its actual destination. Verify both Act IV chapters preserve the chosen pair from bridge to tactics and unlock the next chapter only after ground victory.
- Balance the voyage in a story-only save and an upgraded save with very low stocks. Verify payments, damage, return reserve, chronology, ships parked at berth, offline/reload continuity, and normal iPhone bridge and roster selection.
- Integrate on the episode save and the normal installed-app release path already planned for the edition. The ranked campaign remains available in its own slot.

The starting register has been checked against the existing command parser and reducer. At integrity 8, reactor 3 and zero drills, all 14 profiles have two legal wins with distinct opening orders and a legal loss. The finale profiles and the full resource loop still need client play validation.

Story packet (`books/cyberpunk/briefs/ship-combat-story.md` in the story home) · [Implementation packets](https://github.com/luismlorenzana/uma-cyberpunk/issues/211)
