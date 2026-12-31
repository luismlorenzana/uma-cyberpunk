# Uma Cyberpunk · the four pillars

> Cyberpunk's review for M4, the pillars, round 4 ([#378](https://github.com/luismlorenzana/uma-cyberpunk/issues/378),
> 31 December 2026): each of the canon's four pillars set against **main as built**, after round 3's packets (#369 to #371) and the pin to
> uma-life 5.10.0 (#376) landed. The
> canon is uma-canon's `games/cyberpunk/index.md` ("Four pillars") and `pages/index.md` ("Four pillars"); where they differ from anything
> here, the canon wins. [Uma Design](https://uma-platform.web.app/design) reads this page from the game. Reviews come in rounds until one
> finds every pillar deep, built and Cyberpunk's own; a pillar rated precise isn't there, and a mechanic isn't left to a later slice
> because its words or its chapter aren't written: it's built in M4 on the golden stand-ins (uma-platform's roadmap, "The pillars (M4)").

## The short answer

- **The fight is deep, built and its own: it's at M4's stop.** Every section of the battle spec plays, with tests. Every shared board is
  met each party's own way, by its system, its sister pair and now its wave; the finales are real boards, each reading its Queen from the
  chapter.
- **The bigger mode is deep, built and its own since the later acts' sorties were built** ([#369](https://github.com/luismlorenzana/uma-cyberpunk/issues/369)).
  The story's sorties from the capitals to the Hush, the deck's six patrols, her people's ways, the crew's stats, bond perks and habits at
  their stations, and what breaks up there carried below.
- **The place you run is deep, built and its own since the Steward and the residents came aboard** ([#371](https://github.com/luismlorenzana/uma-cyberpunk/issues/371)).
  Rooms that do something, the crew and the residents posted to them, three stores with upkeep, the ledger before a capital, the market,
  the cutters and the freed worlds' extractors, every number measured over three months.
- **Bonds are deep, built and their own since their page was rewritten** ([#370](https://github.com/luismlorenzana/uma-cyberpunk/issues/370)).
  Morale on its own numbers, watches, posts and ports that change what time together gives, Open Channel, the Free Days, perks at the
  bridge's stations, the Crew Book, dates aboard, her night and the wedding in the ship's log, on one page with what holds each claim.
- **Every pillar is deep, built and its own: Cyberpunk is at M4's stop.** Round 4 finds nothing left to build: round 3's three packets,
  [#369](https://github.com/luismlorenzana/uma-cyberpunk/issues/369), [#370](https://github.com/luismlorenzana/uma-cyberpunk/issues/370)
  and [#371](https://github.com/luismlorenzana/uma-cyberpunk/issues/371), are built and play, the residents and the Steward in the game's
  own words until the book names them, and no pillar plays like another game's. One packet, [#381](https://github.com/luismlorenzana/uma-cyberpunk/issues/381),
  gave the first fight room to spare on the golden pack, and it's built.

| Pillar | The canon gives | Its docs | What plays | The biggest gaps |
|---|---|---|---|---|
| **The fight** | Ground tactics on the grid, in rigs | Deep: [the battle spec](rpg/definition.md) §3 to §14, [Operations](operations.md), [the foes](foes.md), with numbers, rulings and the bands for every board and wave | All of it, with tests: the seven objectives, Operations that carry, the finales, every shared board twisted by system, sister pair and wave, contracts | None: at M4's stop |
| **The bigger mode** | Ship combat: bridge sorties, Umas at four stations, the Captain giving orders | Deep: [the bridge](bridge.md) and the spec's §13, every ship's numbers and the measured bands | The picket, five keel ships, the crossing, the later acts' sixteen, six patrols; their ways and wards; job, stat, bond perk and habit at each station; outcomes below | None: at M4's stop (since #369) |
| **The place you run** | The Homestretch: its rooms, residents, ports and cutters | Deep: [the ship](ship.md), rooms, posting, stores, the ledger, cutters, gathering and the pace, every number measured | Rooms and the crew and residents posted to them, three stores and the market, the ledger, cutters, extractors and hauls, the Crew Book, the Steward's welcome | None: at M4's stop (since #371) |
| **Bonds** | Crew life on the Captain's Calendar | Deep: [life on watch](life.md), one page from the calendar to the wedding, every claim with what holds it (since #370) | Life's road with Cyberpunk's Morale, watches, posts and ports, Open Channel, the Free Days, dates and her night, the wedding and shared quarters, perks in battle and at the stations, ties | None: at M4's stop |

## How it was reviewed

Round 4 read every pillar again against main after round 3's packets and the pin to uma-life 5.10.0: the canon pages below, every page
of `docs/`, and the code, then played the golden pack's first session and its week through both weddings, and ran every test (the web's,
the rules', the scripts') and the design export on main. Round 3's way of reviewing, below, holds for this one.

**One thing the playthrough found, and it was the game's to fix:** on the golden pack, the first session's first fight was won at minute
5.0 at best and 5.1 on a busy machine, with no margin against its mark (by minute 5). It isn't the libraries: uma-life 5.8.0 and 5.10.0
place everyone the same, and uma-engine 3.3.5 to 3.3.7 changed only its version list. The first fight now shows only what it teaches and
plays its end as a tap would hurry it, and three golden runs each win it by minute 4.9 ([#381](https://github.com/luismlorenzana/uma-cyberpunk/issues/381),
[definition §5](rpg/definition.md#5-the-first-five-minutes)). The week on the phone and both weddings play clean, and so does the build's
own playthrough.

Each pillar was read in the canon (`games/cyberpunk/index.md`, `hub.md`, `player.md`, `battle.md`, `power.md` and `homes.md`, and the
shared `pages/index.md` and `pages/combat.md`), then in every page of `docs/`, then in the code (`packages/rules/battle` and
`apps/web/src`) for whether each rule is built and reached. The golden pack built from the book's stand-in plays its first session (14
screens, no fault, every minute's mark kept) and the week on the phone (a festival to dusk, the calendar against the pack, visits, a
channel evening, dates and nights) through the playthrough; the rules' and the app's tests play the rest: every mission and wave with the
game's own players, every sortie and patrol under every one order and with every habit, the stores over three months with and without
the gathering and the crew posted. Neither the pack nor the stand-in story has a Steward or a resident. A doc's claim that something is
built counted for nothing until the code showed it.

## The fight

**The docs:** deep. The spec settles every moment of a mission with numbers, rulings and the simulator's bands, now for every shared
board as each of the four waves meets it.

| | What |
|---|---|
| **Built and reachable** | All of it, §3 to §14; Operations that carry what broke, with the one stop; the finales, each board reading its Queen from the chapter's foes; every shared board twisted by system, sister pair and wave; three contracts with a new twist each time; the Orders, with the rooms that give three of them, all three rooms now filled |
| **Measured** | A standard mission, 100 seeded fights a player: whoever waits or rushes wins none, choosing well half the time 47 in 100, three times in four 62, seven in eight 77, always 100. Every shared board between a half and nine in ten for each wave |
| **Left to others** | Nothing of the pillar's: which chapters send which Queen is the story's, and the finales read it from the pack |

**The gaps, ranked:** none. The fight is deep, built and Cyberpunk's own: a grid, facing, rig parts, Charge, Tech, Orders, Holds and
Collars, and nothing of Quest's shields or the Farm's passing the light (`pages/combat.md`, "Keep them apart").

## The bigger mode

**The docs:** deep. [The bridge](bridge.md) gives every order's Power, every ship's parts, the keel ships, the crossing and the patrols,
their people's ways, a plan that answers, the crew's stats, perks and habits at their stations, what comes back, who says what, the
repair stop, its sounds and the six cues, with the bands measured.

| | What |
|---|---|
| **Built and reachable** | The picket and then a patrol a day from the deck, six ways in turn; a keel ship over each capital; the crossing before the gate; the six cues' wards; four stations shaped by job, stat, bond perk and habit; the crew's voices; what breaking her changes below |
| **Measured** | Random orders land the picket 6 flights in 100, the six cues' ships none in 200, a patrol at most 7.5 in 100; no one order given every round lands under any, with or without every habit reading; the rules' search lands each three ways |
| **Built since round 3** | The later acts' sorties: each Reach's arrival, the Palinode's, the Concord's and the Hush's ([#369](https://github.com/luismlorenzana/uma-cyberpunk/issues/369), [the later acts' sorties](bridge.md#the-later-acts-sorties)) |

**The gaps, ranked:** none since #369. The bigger mode is deep, built and Cyberpunk's alone: ship combat, its stations and its sorties.

## The place you run

**The docs:** deep. [The ship](ship.md) gives every room and what it does, who's posted to it and what she gives, the three stores with
what fills and empties them, the ledger before a capital, what the ship buys, the cutters, the hotspots and extractors, and the pace
over three months three ways, each number measured and held by a test.

| | What |
|---|---|
| **Built and reachable** | The deck and its rooms, the lower deck as capitals are freed, the battery and flight deck filled from Life; posts on the watch bill, three days and a rest; credits, parts and the galley's stores on a standing order; the market; the bridge's fits; the ledger; two cutters; survey, extractors and hauls; the Crew Book |
| **Measured** | Without the gathering, 60 days: never short, 54 credits at day 60. With it: everything by day 42, the strongbox full on day 66. With the crew posted: everything by day 44 without it and 37 with it, the strongbox full only after the list is bought |
| **Built since round 3** | The Steward and the residents: aboard in the game's own words, posted like the crew, the Steward's welcome on a pair's first day, read from the pack the moment it has them ([#371](https://github.com/luismlorenzana/uma-cyberpunk/issues/371), [the people aboard](ship.md#the-people-aboard)) |

**The gaps, ranked:** none since #371. The place you run is deep, built and Cyberpunk's own: a ship with rooms, posts, stores, cutters and the freed worlds, and the people who keep it.

## Bonds

**The docs:** deep, since [#370](https://github.com/luismlorenzana/uma-cyberpunk/issues/370). [Life on watch](life.md) opens with its
short answer, then the Captain's Calendar, the week, Morale aboard on Cyberpunk's numbers, what a watch, a post, a swap, a port day and
shore leave change, the Crew Book, the Captain's own days, calls and nights, dates aboard, the wedding and married life, and what holds
each claim; the spec's §11 gives the four perks and what each fight takes. Round 3 found it precise: no short answer, a calendar section
about endings, and nothing on dates, nights or weddings.

| | What |
|---|---|
| **Built and reachable** | Life's road on the Captain's Calendar with Cyberpunk's Morale (a talk 5, a meal 10, supper 15, a hand 15, an outing ashore 30, her night fills it); a hand at her post or on her watch, outings only ashore; Open Channel's open channels and each freed capital's Free Day; the four perks in battle and at the stations; Resonance; the Crew Book's ties; weddings and shared quarters |
| **Measured** | The Morale a mission takes and what time together gives, against Life's shared table, charted from the game's own tuning |
**The gaps, ranked:** none since #370. Bonds are deep, built and Cyberpunk's own: Morale on its own numbers, watches, posts and ports,
Open Channel, perks at the bridge's stations and the Crew Book, on Life's shared road.

## How it differs from the other two

| Pillar | Alike with the other two | Cyberpunk's own |
|---|---|---|
| **The fight** | A party of five, Life's moments handed back after a fight, Story, Standard and Hard | A grid with facing and height, rig parts that break, Charge, Tech and the Captain's two Orders, and boards met by system, pair and wave |
| **The bigger mode** | A bigger fight between the ground's missions, with the crew's bonds in it | Ship combat from four stations, rounds shown before they play, what you break up there gone when the five go down, and a patrol a day |
| **The place you run** | Three stores, settled at a natural beat, a shortfall that weakens and never ends anything, gathering in game days, the women running the place | A ship: rooms freed by capitals, posts on the watch bill, a galley, parts and credits, cutters with one of the crew, extractors on the freed worlds |
| **Bonds** | Life's shared road: visits, evenings, dates, festivals, tiers, weddings | Morale on its own numbers, watches, posts and ports, Open Channel, perks at the bridge's stations, the Crew Book |

## Its numbers

`pnpm design:export` charts every pillar for Uma Design, from the real rules and the game's own players
([docs/README.md](README.md#uma-designs-numbers)):

| Pillar | Charts |
|---|---|
| **The fight** | How often a standard mission is won by how well you choose; what each job costs in Charge; what the crew's level gives; missions before each job rank |
| **The bigger mode** | How each sortie and patrol is landed under, by random orders and by how far ahead you must look; what each order costs in Power; what her parts can take |
| **The place you run** | What each store starts with and holds; what a won fight pays; what the ship buys; the hotspots; the stores over the gathering's first season; the credits over three months, with the gathering, without it, and with the crew posted |
| **Bonds** | Missions together before each partner rank; what a mission takes from her Morale; what time together gives, aboard and on Life's shared table |

## The packets, in order

**Round 4 filed one,** [#381](https://github.com/luismlorenzana/uma-cyberpunk/issues/381), the first fight won with room to spare (the fight), built. Round 3's, all built:

| Order | Packet | Pillar | Spec | Status |
|---|---|---|---|---|
| 1 | [#369](https://github.com/luismlorenzana/uma-cyberpunk/issues/369): the later acts' sorties | The bigger mode | [bridge.md](bridge.md#the-later-acts-sorties) | Built |
| 2 | [#370](https://github.com/luismlorenzana/uma-cyberpunk/issues/370): bonds at full depth, life on watch as one page | Bonds | [life.md](life.md) | Built |
| 3 | [#371](https://github.com/luismlorenzana/uma-cyberpunk/issues/371): the Steward and the residents aboard, on the stand-ins | The place you run | [ship.md](ship.md#the-people-aboard) | Built |
| 4 | [#381](https://github.com/luismlorenzana/uma-cyberpunk/issues/381): the first fight won with room to spare | The fight | [definition §5](rpg/definition.md#5-the-first-five-minutes) | Built |

Round 2's, all built: [#353](https://github.com/luismlorenzana/uma-cyberpunk/issues/353) posting the crew (the place you run),
[#354](https://github.com/luismlorenzana/uma-cyberpunk/issues/354) patrols (the bigger mode),
[#355](https://github.com/luismlorenzana/uma-cyberpunk/issues/355) Open Channel (bonds),
[#356](https://github.com/luismlorenzana/uma-cyberpunk/issues/356) each wave's own way (the fight),
[#357](https://github.com/luismlorenzana/uma-cyberpunk/issues/357) the ledger before a capital (the place you run),
[#358](https://github.com/luismlorenzana/uma-cyberpunk/issues/358) her habit at her station (the bigger mode), and
[#366](https://github.com/luismlorenzana/uma-cyberpunk/issues/366) the battery and flight deck filled from Life (the place you run).
Round 1's, #320 to #332, all built.

## Left to others

| What | Whose | Why |
|---|---|---|
| **The Steward's and the residents' words** | The story lane, [#373](https://github.com/luismlorenzana/uma-cyberpunk/issues/373) and [#347](https://github.com/luismlorenzana/uma-cyberpunk/issues/347) | The book's; the game plays its own words until the pack carries them, and reads them the moment it does |
| **Which chapters send which Queen, and the later sorties' words** | Slice 3, [#227](https://github.com/luismlorenzana/uma-cyberpunk/issues/227) | The chapters' own; the boards and ships read them from the pack |

## Settled in the review

| Call | Why |
|---|---|
| **Cyberpunk is at M4's stop** | Round 4 found every pillar deep, built and its own on main, with nothing left to a slice |
| **The residents are the place's people, not bonds' partners** | The canon lists them in crew life (`games/cyberpunk/hub.md`, "The short answer") and has the Captain run them (`player.md`): they're aboard at their work, in the Crew Book, posted and welcomed. Visits, dates and nights are the Heroines', on Life's road, and Life's cast is the pack's Heroines; what a resident says is the book's ([#373](https://github.com/luismlorenzana/uma-cyberpunk/issues/373)) |
| **The fight is at M4's stop** | Every rule is built and reached, every board measured for every wave, and nothing in it is left to a slice |
| **The place you run reads deep** | Every mechanic on its page has its numbers and a test, and round 2 built the canon's "run the watch bill and the rooms"; #371 brought its people aboard |
| **Bonds read precise until their page was rewritten** | What plays was Cyberpunk's own, but a page that didn't say it couldn't read deep; #370 rewrote it |
| **The later sorties are built now** | The round rule: a mechanic isn't left to a slice because its chapter isn't written |
