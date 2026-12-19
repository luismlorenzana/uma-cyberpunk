# GH8B · Captain’s Calendar, dates and Morale

The installed Campaign Edition uses one social watch and one Operations watch. Calendar and Crew Book open the same visit and booking rules. The shipped RL1 archive continues to use its established rest and readiness. An adopted release with the accepted UC43 social register uses Morale. Ranked keeps its own entry, save and selection.

## Social watch and receipts

- A week spans seven Captain’s Calendar days. A heroine with an accepted Romance can book the aboard or shore route at its recorded port. True Love opens the third route. Her berth, current presence and the registered chapter must qualify. A shore date uses a Free watch with Homestretch at the approved port.
- Booking looks seven days ahead and reserves Free watch and its Night for one heroine. Moving or cancelling releases both holds. The same eligibility rule runs when booking and starting. Dates under way keep their archive, heroine, original watch and choices. Their reopen path uses the saved run even when presence or port has changed.
- A started date uses the Free watch. A Story decline frees the still-pending Night and records the decline. The affirmative flag and completed Story morning record a stay and refill the heroine’s Morale. The settled date uses her weekly slot in either outcome. Operations and travel leave that slot on its original calendar week.
- Saves keep the latest weekly receipt per heroine and the latest memory for each route and invitation outcome. Both record the immutable release. Memory uses recorded choices and has no scheduling, resource, Morale or progression writes. Save version 1 and the scoped cloud slot remain in use.

## Morale and Operations

Morale starts at 0 and caps at 100 for each heroine. An approved conversation adds 10. An approved date stay or pinned personal-night heart branch with its morning fills the bar. Choosing to leave, friendship and memory replay spend no Morale and earn no stay refill. A confirmed stay on the new book gives one meter refill instead of a new legacy rest receipt. Existing rest receipts retain their unused lane through expiry. If valid for a launch they take priority over Morale for that heroine on the ground or for the sortie on the bridge.

A qualifying launch spends 25 from the used heroine. Every qualifying deployed ground seat gets +1 opening Charge. A full bar grants +1 Core armor at Deep Trust, Romance and True Love. Full Romance and True Love grant +2 Charge total, capped by the rig. The bridge uses at most one assigned heroine’s Morale, preferring the fullest bar and then the fixed station order. Her station gets +1 opening shield, or +2 at full Romance or True Love. The accepted perk lines describe each bond tier in Crew Book. The game owns every number. At empty Morale and without a carried rest receipt, the input uses base stats.

The ground board freezes seats, fits, perks and the paid meter snapshot on Deploy. The bridge freezes stations, cutter charges and readiness on Launch sortie. Retry reuses those inputs. First-clear ground rewards and bridge clearance settle once. Bridge clearance advances Operations by one watch. Advancing the Captain’s Calendar leaves Engineering, projects, cutter costs and Operations time alone.

## Normal-entry acceptance route

1. Open Campaign Edition → Homestretch → Crew Book. Select a boarded heroine from the approved trace with the accepted Romance and a berth. Check the current perk line and Morale.
2. Open Calendar → Weekly dates at her port. Book a Free watch and pause her date at the invitation. Reload and resume under the pinned archive. Choose the decline, confirm the released Night and replay the declined memory from Crew Book.
3. Book the same heroine next week and accept her invitation. Complete the pinned morning and check full Morale. Open Operations and deploy her in a ground formation. Check the preview, frozen input and first spend. Pause and resume the board. On a retry, compare the input and meter with the previous attempt.
4. Open a qualified bridge sortie. Assign the same heroine to an actual station. Compare her frozen shield and spend with an ineligible or unassigned seat. Pause, reopen and settle. Compare the stationary Captain’s date and the advanced Operations watch. Advance Calendar and compare Engineering, construction and stores again.

The automated fixture in \`apps/web/src/edition/relationships.test.ts\` runs through these shared scheduling, archive, launch, retry and settlement entry points. The importer fixture covers the three date rows, exact byte pins and the required authored outcome. CI also runs the archived-profile and parallel Ranked and Edition regressions. Device acceptance belongs to the selected authored release.

## GH8C input and approval gate

The checked Story front still points to the accepted RL1 book (2026-12-18). The existing relationship register is \`784a33840b761f5dbb48b8a3013f5fcad2cb37bdcde133faba7b2d3d2467ca8a\` with Story base \`791c9fe50d4232bcfac99f31c80273fd637a0b80d1e2e946a01ab6276eda919a\`. The local UC43 packet lacks its delivery and accepted receipt. Its frozen sync plan digest is \`92d6568f778c26f327c26afbce3b9f5416ac258bff071d042545ae353fa9dd06\`. This identifies the planned input, subject to comparison against the accepted receipt.

- Use the BOOK-declared roots and \`kit/handback/uc43.json\`. Confirm the accepted sync, 200 heroine profiles and personal nights, the ten exact route expansions, the 480 approved duet bindings, the 600 date chapter hashes from \`relationships/dates.json\`, and the 200 four-tier entries from \`relationships/perks.json\`. Use the approved branch and morning trace for the first end-to-end route. Preserve the prior party and chapter IDs. The receipt admits the original relationship base pin for the authorized handback, with each current chapter and morning checked separately.
- Complete Prism intake and the accepted beats in GH8C. Verify the bridge register’s exact 28 consumer anchors and current bridge Story pin after the approved source changes. The previous bridge-cue register is \`a8355f457ae1c73939ca6f518317905add4d454e7ad392fff66fbbd6145ef2a1\`. Rebind and verify the new pin before staging.
- For the chosen route, obtain the approved date and morning backdrop and exact heroine outfit and expression bindings by chapter, scene and step. Carry existing approved personal-night cues when their positions still match. If the path uses a cut, bind its authorized image digest, timing and portrait visibility. Date scene Art also pins \`datesRevision\`; personal-night and relationship scenes still pin \`relationshipRevision\`. Use the identical approved slot and digest for any bridge cue or ground appearance tested in the path and record optional fallbacks. The actual approved placement IDs and asset hashes come from the private Art handback after Story acceptance.

Use the [GH8A staging and ancestry checks](edition-release-boundary.md) for the candidate and rollback. Keep the current authored selection until GH8C has both the accepted Story and matching Art receipt and has verified the social-to-combat path.
