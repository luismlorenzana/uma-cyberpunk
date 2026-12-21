# GH8B · Captain’s Calendar, dates and Morale

The installed Campaign Edition uses one social watch and one Operations watch. Calendar and Crew Book open the same date and booking rules. The selected UC43 book uses Morale. The retained RL1 archive keeps its established rest and readiness. Ranked keeps its own entry, save and selection.

## Social watch and receipts

- A week spans seven Captain’s Calendar days. A heroine with an accepted Romance can book the aboard or shore route at its recorded port. True Love opens the third route. Her berth, current presence and the registered chapter must qualify. A shore date uses a Free watch with Homestretch at the approved port.
- Booking looks seven days ahead and reserves Free watch and its Night for one heroine. Moving or cancelling releases both holds. The same eligibility rule runs when booking and starting. Dates under way keep their archive, heroine, original watch and choices. Their reopen path uses the saved run even when presence or port has changed.
- A booked date uses the Free watch. A Story decline frees the still-pending Night and records the decline. Completing the authored affirmative continuation records a stay and refills the heroine’s Morale. The settled booking records her weekly outcome. Operations and travel leave that receipt on its original calendar week.
- **Start date** opens the chosen route at its authored port. Canon requires an eligible Free watch and its Night for both immediate and booked starts. Calendar and Heroines show the signed venue. New runs keep the Story archive and the verified presentation revision or native fallback. A paused instance reopens through **Resume date**.
- Saves keep the latest weekly receipt per heroine, memories for booked routes and outcomes, and a memory for each immediately started date instance. Both paths pin the immutable Story release. The immutable chapter provides the venue for booked dates. Immediate dates also record the selected venue. New memories keep the presentation choice made at start. Replaying the recorded choices leaves scheduling, resources, Morale and progression intact.

## Approved daily dates

The first two parties can receive an additive `kit/handback/daily-dates.json` alongside the unchanged `uc43.json`. The book handback uses schema 1, its truthful `accepted` and `by`, the exact `uc43Sha256` and `datesSha256`, and `dates` containing the approved route IDs. The importer only admits existing exact date chapters for those seats. Each approved pool includes a Dating-stage route aboard. The live signed book stays weekly until it includes that handback.

Calendar and Heroines use the same native rules for date launches and appointments. Approved daily routes ordinarily use a Free watch and its Night. They retain their authored port and share one date per heroine per Captain’s day. A booked or consumed watch still blocks reuse. New receipts record their starting watch. Older booked receipts can use an exact matching Journal entry. An older receipt with an unknown day still covers its original week. An approved daily pool makes new Dating progress require Trusted and preserves already settled courtship.

When the accepted detached cadence includes her authored shore date, a crew member assigned to an active duty can use the shore route during that day’s Duty watch at its approved port. The duty roster must be able to cover her assignment. The booking holds the shore release and its paired Night. Free watch stays available for unrelated activity. A cancelled booking releases its holds. Goodnight frees the exact date’s Night. The shore slot and archive remain recorded on reload, and settlement uses the same daily quota and Morale receipt. Outside the approved cadence, the ordinary booking rules apply.

## Morale and Operations

Morale starts at 0 and caps at 100 for each heroine. An approved conversation adds 10. An approved date stay or pinned personal-night heart branch with its morning fills the bar. Choosing to leave, friendship and memory replay spend no Morale and earn no stay refill. A confirmed stay on the new book gives one meter refill instead of a new legacy rest receipt. Existing rest receipts retain their unused lane through expiry. If valid for a launch they take priority over Morale for that heroine on the ground or for the sortie on the bridge.

A qualifying launch spends 25 from the used heroine. Every qualifying deployed ground seat gets +1 opening Charge. A full bar grants +1 Core armor at Deep Trust, Romance and True Love. Full Romance and True Love grant +2 Charge total, capped by the rig. The bridge uses at most one assigned heroine’s Morale, preferring the fullest bar and then the fixed station order. Her station gets +1 opening shield, or +2 at full Romance or True Love. The accepted perk lines describe each bond tier in Crew Book. The game owns every number. At empty Morale and without a carried rest receipt, the input uses base stats.

The ground board freezes seats, fits, perks and the paid meter snapshot on Deploy. The bridge freezes stations, cutter charges and readiness on Launch sortie. Retry reuses those inputs. First-clear ground rewards and bridge clearance settle once. Bridge clearance advances Operations by one watch. Advancing the Captain’s Calendar leaves Engineering, projects, cutter costs and Operations time alone.

## Normal-entry acceptance route

1. Open Campaign Edition → Homestretch → Crew Book. Select a boarded heroine from the approved trace with the accepted Romance and a berth. Check the current perk line and Morale.
2. Open Calendar or Crew Book → Dates at her port. Use **Start date** to open the selected scene, or book its Free watch for the scheduled path. Pause at the invitation, reload from the pinned archive and choose the decline. For the scheduled path, confirm that the Night is released. Replay the decline from Crew Book.
3. Book the same heroine next week and accept her invitation. Complete the pinned morning and check full Morale. Open Operations and deploy her in a ground formation. Check the preview, frozen input and first spend. Pause and resume the board. On a retry, compare the input and meter with the previous attempt.
4. Open a qualified bridge sortie. Assign the same heroine to an actual station. Compare her frozen shield and spend with an ineligible or unassigned seat. Pause, reopen and settle. Compare the stationary Captain’s date and the advanced Operations watch. Advance Calendar and compare Engineering, construction and stores again.

The automated fixture in \`apps/web/src/edition/relationships.test.ts\` runs through these shared scheduling, archive, launch, retry and settlement entry points. The importer fixture covers the three date rows, exact byte pins and the required authored outcome. CI also runs the archived-profile and parallel Ranked and Edition regressions. Device acceptance belongs to the selected authored release.

## Production acceptance

The installed [Campaign Edition entry](https://uma-cyberpunk.web.app/campaign/edition) selects UC43 with 200 seats, 600 dates, 200 personal nights and 1,000 relationship activities. Calendar and Crew Book expose Deep Trust, Romance and True Love. True Love requires the Romantic relationship, the personal Night Visit and the authored prerequisites. It unlocks each heroine’s third date route and top Morale perk.

Use Homestretch Quarters for the two Heart signs and the Bridge for the two Deed signs. Their normal triggers are Deep Trust, True Love, a capital settlement and Lark. The later sign on each side requires its earlier sign. The accepted Lark epilogue is in the shared archive. Its normal entry requires the account readback for all six verified Prism sides. The current Edition catalog declares zero seat-specific Act IV endings.

A signed receipt accounts for all 2,200 Standard Base Art objects, with 11 slots for each seat. Each of the five boards had a byte-integrity sample for every slot. The normal social-art selector is empty. Social stages use their native figures when walking atlases are absent. Dialogue can use the approved Neutral or native stand-in, and a date scene can use its approved venue treatment or native background.

The signed acceptance uses the deployed application and the current and retained archives with detached test profiles. Edition’s existing save slot and the Ranked entry can be checked independently. See the [compatibility and rollback contract](edition-release-boundary.md), the [UC43 cutover](../handoff/archive/edition-content-and-art-cutover.md), and the [production deployment](https://github.com/luismlorenzana/uma-cyberpunk/actions/runs/50712162348).

## Later Story and Art delivery

Use the BOOK-declared roots, the exact UC43 handback and its accepted relationship correction when compiling Edition. A later source revision must keep the archive ancestry and prove every affected dependency. Select a calendar-art catalog only when each approved walking atlas, full-frame image and date cue matches its exact consumer, and pass the expected generation to the [calendar art publisher](../handoff/tasks/calendar-social-art-and-playable-dates.md). A Ranked picker route needs a separate accepted route row with its exact venue, stay and decline, and the morning or closure where the story declares it.
