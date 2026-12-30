# Uma Cyberpunk · the four pillars

> Cyberpunk's review for M4, the pillars, round 2 ([#352](https://github.com/luismlorenzana/uma-cyberpunk/issues/352),
> 30 December 2026): each of the canon's four pillars set against **main as built today**, after the first round's packets (#320 to
> #332) landed.
> The canon is uma-canon's `games/cyberpunk/index.md` ("Four pillars") and `pages/index.md` ("Four pillars"); where they differ from
> anything here, the canon wins. The first round's review lived in uma-platform's roadmap; this one lives here, and
> [Uma Design](https://uma-platform.web.app/design) reads it from the game. Reviews come in rounds until one finds every pillar deep,
> built and Cyberpunk's own (uma-platform's roadmap, "The pillars (M4)").

## The short answer

- **The fight is deep, built and its own.** Every section of the battle spec plays, with tests, and the first round's gaps are closed:
  the finales are real boards, an Operation carries what broke, every party meets a shared board its system's way. What's left: the
  four waves of a system's parties meet each board the same way.
- **The bigger mode is deep now, and almost all built.** Seven sorties, each ship her own, the six cues' wards, her people's ways, the
  crew's voices and bond perks at their stations, and what breaks up there carried below. What's left: the deck's own sortie is the same
  picket every time, and a Heroine's habit counts for nothing at her station.
- **The place you run is precise, and plays as a ship with stores.** Rooms that do something, three stores with upkeep, the market,
  two cutters, the freed worlds' extractors, the Crew Book; the sims say it neither starves nor floods. What's left: nobody's posted to a
  room (the watch bill is seeded, and the women don't run the place yet), and the ledger before a capital never says what's missing.
- **Bonds are precise, and Cyberpunk's own.** Morale on its own numbers, watches and ports that change what time together gives, bond
  perks at the bridge's stations, the Crew Book's ties, the pack's festivals and each freed capital's Free Day. What's left: Open Channel's
  open channels.
- **Not yet at M4's stop:** no pillar plays like another game's, but the place you run and bonds aren't deep, and six packets are
  filed, in order: [#353](https://github.com/luismlorenzana/uma-cyberpunk/issues/353) to
  [#358](https://github.com/luismlorenzana/uma-cyberpunk/issues/358), below.

| Pillar | The canon gives | Its docs | What plays | The biggest gaps |
|---|---|---|---|---|
| **The fight** | Ground tactics on the grid, in rigs | Deep: [the battle spec](rpg/definition.md) §3 to §14, [Operations](operations.md), [the foes](foes.md), with numbers, rulings and the simulator's bands | All of it, with tests: the seven objectives, Operations that carry, the finales, twists, contracts. Every Heroine on her own sheet from the pack | The four waves meet a system's boards the same way |
| **The bigger mode** | Ship combat: bridge sorties, Umas at four stations, the Captain giving orders | Deep: [the bridge](bridge.md) and the spec's §13, with every ship's numbers and the measured bands | All of it, with tests: the picket, five keel ships and the crossing, the six cues, their ways, the crew's perks and voices, outcomes below | The deck's sortie is the same picket every time; her habit doesn't count at her station |
| **The place you run** | The Homestretch: its rooms, residents, ports and cutters | Precise: [the ship](ship.md), the rooms, the stores, the cutters, the gathering and the pace, with numbers | The rooms and what they do, three stores and the market, the cutters, extractors and hauls, the Crew Book | Nobody's posted to a room; the ledger before a capital says nothing's missing; the residents wait on the pack |
| **Bonds** | Crew life on the Captain's Calendar | Precise: [life on watch](life.md) (Morale aboard, watches and ports, the Crew Book), the spec's §11 | Life's road with Cyberpunk's Morale, watches and ports, perks in battle and at the stations, ties, the festivals and the Free Days | Open Channel doesn't open the channels |

## How it was reviewed

Each pillar was read in the canon (`games/cyberpunk/index.md`, `hub.md`, `player.md`, `battle.md`, `power.md`, `homes.md`, and the
shared `pages/index.md` and `pages/combat.md`), then in every page of `docs/`, then in the code (`packages/rules/battle` and
`apps/web/src`) for whether each rule is built and reached. Then it was played: the golden pack built from the book's stand-in (2,998
pieces, 200 Heroines in 40 parties, every check passing) through the playthrough. The first session plays 14 screens in 10.8 minutes
with no fault, every minute's mark kept; the week on the phone plays a festival through dusk, the calendar against the pack, a visit, a
channel evening, two dates and nights. The rules' and the app's tests play the rest: every mission with the game's own players, every
sortie under every order, the stores over three months. [Uma Design](https://uma-platform.web.app/design) charts all four pillars from
`pnpm design:export` (see "Its numbers", below). A doc's claim that something is built counted for nothing until the code showed it.

## The fight

**The docs:** deep. The spec settles every moment of a mission with numbers (turns by Speed, parts and breaks, Charge, height, cover,
ground that changes, the six slots of a rig, two hundred sheets, levels and partners, the Orders, losing), with rulings and the
simulator's measured bands for every board.

| | What |
|---|---|
| **Built and reachable** | All of it: every section from §3 to §14. The seven objectives, taught in order; Operations that carry what broke, with the one stop; the two finales, each on a real board; every shared board twisted by its system and by which of its sister pair; three contracts with a new twist each time; the Orders, with the rooms that give three of them |
| **Measured** | A standard mission, 100 seeded fights a player: whoever waits or rushes wins none, choosing well half the time wins 47 in 100, three times in four 62, seven in eight 77, always 100 |
| **Not built** | A wave's own way: parties 11, 21 and 31 meet each board exactly as party 1 does |
| **Left to others** | Which Queens the finales put together (slice 3, [#227](https://github.com/luismlorenzana/uma-cyberpunk/issues/227)); the real 200 sheets, from the pack ([uma-platform #276](https://github.com/luismlorenzana/uma-platform/issues/276)) |

**The gaps, ranked:**

1. **The four waves meet a system's boards the same way.** The twist reads the system and the sister pair, so a wave's ten parties meet
   a board ten ways, but a system's party in the second, third or fourth wave meets it as the first did. →
   [#356](https://github.com/luismlorenzana/uma-cyberpunk/issues/356), [each wave](rpg/definition.md#each-wave).

It plays as Cyberpunk's own: a grid, facing, rig parts, Charge, Tech, Orders, Holds and Collars. No Breaks of a shield, no Focus saved,
no passing the light (`pages/combat.md`, "Keep them apart").

## The bigger mode

**The docs:** deep. [The bridge](bridge.md) gives the ship as a rig you stand inside, four stations each held by a Heroine, every order's
Power, what each ship's parts can take, the five keel ships and the crossing, their people's ways, a plan that answers, the crew's stats
and perks at their stations, what comes back, who says what, the repair stop, its sounds and the six cues, with the bands measured.

| | What |
|---|---|
| **Built and reachable** | The picket from the deck, a keel ship over each capital, the crossing before the gate; the six cues' wards; each ship's way; the answer when her guns break; four stations shaped by job, stat and bond perk; the crew's voices; what breaking her changes below; the pair choice; the sortie's pay, wear and Morale |
| **Measured** | Random orders land the picket 6 flights in 100 and the six cues' ships none in 200 each; no one order given every round lands under any; the rules' search finds a way under every one, keeping one line a round in mind for five of them, two for the crossing and four for the survey approach |
| **Not built** | The deck's sortie flown again is the same picket the same way; a Heroine's habit doesn't count at her station |
| **Left to others** | The book's other sorties (each Reach's arrival, the Palinode's, the Concord's, the Hush's), flown on these rules when slice 3 writes their chapters |

**The gaps, ranked:**

1. **The deck's sortie is the same picket every time.** It's the bridge's only sortie between chapters, flown whenever a pair's aboard,
   and nothing about it changes. → [#354](https://github.com/luismlorenzana/uma-cyberpunk/issues/354), [patrols](bridge.md#patrols).
2. **Her habit counts for nothing at her station.** Her job, her stat and her bond do; the passive that says how she likes to fight
   doesn't. → [#358](https://github.com/luismlorenzana/uma-cyberpunk/issues/358),
   [her habit at her station](bridge.md#her-habit-at-her-station).

It's Cyberpunk's alone: ship combat, its stations and its sorties. Never Quest's walls held at posts, never the Farm's two fronts
(`pages/combat.md`, "Keep them apart").

## The place you run

**The docs:** precise. [The ship](ship.md) gives every room and what it does, the three stores with what fills and empties them and
what each is for, what the ship buys, the cutters, the freed worlds' hotspots and extractors, and the pace over three months, with
numbers; what it doesn't give yet is who runs the place.

| | What |
|---|---|
| **Built and reachable** | The deck and its rooms, the lower deck as capitals are freed, each room saying what it does; credits, parts and the galley's stores, settled at the day's end on a standing order; the market at port; the bridge's fits; two cutters sent with one of the crew; survey, extractors and hauls; the Crew Book with everyone aboard and their ties |
| **Measured** | Without the gathering, 60 days: never short, the six things bought on days 1 to 68, 54 credits at day 60. With it from day 30: everything by day 42, the strongbox full on day 66 and never before the list is bought |
| **Not built** | Posting: the watch bill is a seeded rotation with one swap a day, and nobody's posted to a room; the ledger before a capital |
| **Left to others** | The residents and the Steward as pack people ([#347](https://github.com/luismlorenzana/uma-cyberpunk/issues/347), the story lane's); Life's battery and flight-deck spots ([uma-platform #479](https://github.com/luismlorenzana/uma-platform/issues/479)) |

**The gaps, ranked:**

1. **Nobody's posted to a room.** The canon has the Captain run the watch bill, the rooms and the residents, and the research has the
   women run the place; the rooms do their work with nobody in them. →
   [#353](https://github.com/luismlorenzana/uma-cyberpunk/issues/353), [posting the crew](ship.md#posting-the-crew).
2. **The ledger before a capital says nothing's missing.** The briefing says what the ship brings, never what it's short of. →
   [#357](https://github.com/luismlorenzana/uma-cyberpunk/issues/357), [the ledger](ship.md#the-ledger).
3. **The residents wait on the pack.** Anyone aboard with no party stands in; the story lane writes them
   ([#347](https://github.com/luismlorenzana/uma-cyberpunk/issues/347)).

## Bonds

**The docs:** precise. [Life on watch](life.md) gives the week, Morale aboard on Cyberpunk's own numbers, what a watch, a swap, a port
day and shore leave change, and the Crew Book; the spec's §11 gives the four perks and what each fight takes.

| | What |
|---|---|
| **Built and reachable** | Life's road on the Captain's Calendar, with Cyberpunk's Morale (a talk 5, a meal 10, supper 15, a hand 15, an outing ashore 30, her night fills it); a hand on her watch, outings only ashore; the four perks in battle and at the bridge's stations; Resonance when you call her name; the Crew Book's ties and what each partner rank does; the pack's four festivals, and each freed capital's Free Day, kept as a festival day every year |
| **Measured** | The Morale a mission takes (a short one, a standard one, an Operation) and what time together gives, against Life's shared table, are charted from the game's own tuning |
| **Not built** | Open Channel's own rule: every channel stays open that day |

**The gaps, ranked:**

1. **Open Channel doesn't open the channels.** The four big festivals play from the pack, and each freed capital's Free Day is kept as
   a festival day every year; but on Open Channel, when the canon has every channel stay open, a channel's as shut as any other day. → [#355](https://github.com/luismlorenzana/uma-cyberpunk/issues/355),
   [the Captain's own days](life.md#the-captains-own-days).

## How it differs from the other two

| Pillar | Alike with the other two | Cyberpunk's own |
|---|---|---|
| **The fight** | A party of five, Life's moments handed back after a fight, Story, Standard and Hard | A grid with facing and height, rig parts that break, Charge, Tech and the Captain's two Orders |
| **The bigger mode** | A bigger fight between the ground's missions, with the crew's bonds in it | Ship combat from four stations, rounds shown before they play, and what you break up there gone when the five go down |
| **The place you run** | Three stores, settled at a natural beat, a shortfall that weakens and never ends anything, gathering in game days | A ship: rooms freed by capitals, a galley, parts and credits, cutters with one of the crew, extractors on the freed worlds |
| **Bonds** | Life's shared road: visits, evenings, dates, festivals, tiers, weddings | Morale on its own numbers, watches and ports, perks at the bridge's stations, the Crew Book |

## Its numbers

`pnpm design:export` charts every pillar for Uma Design, from the real rules and the game's own players
([docs/README.md](README.md#uma-designs-numbers)):

| Pillar | Charts |
|---|---|
| **The fight** | How often a standard mission is won by how well you choose; what each job costs in Charge; what the crew's level gives; missions before each job rank |
| **The bigger mode** | How a sortie is landed under, by random orders and by how far ahead you must look; what each order costs in Power; what each of her parts can take, sortie by sortie |
| **The place you run** | What each store starts with and holds; what a won fight pays; what the ship buys; the hotspots; the stores a day over the gathering's first season; the credits over three months |
| **Bonds** | Missions together before each partner rank; what a mission takes from her Morale; what time together gives, aboard and on Life's shared table |

## The packets, in order

| Order | Packet | Pillar | Spec | Status |
|---|---|---|---|---|
| 1 | [#353](https://github.com/luismlorenzana/uma-cyberpunk/issues/353): post the crew, the watch bill and the rooms | The place you run | [ship.md](ship.md#posting-the-crew) | Built |
| 2 | [#354](https://github.com/luismlorenzana/uma-cyberpunk/issues/354): patrols, the deck's sortie a new way | The bigger mode | [bridge.md](bridge.md#patrols) | Built |
| 3 | [#355](https://github.com/luismlorenzana/uma-cyberpunk/issues/355): Open Channel, every channel open | Bonds | [life.md](life.md#the-captains-own-days) | Built |
| 4 | [#356](https://github.com/luismlorenzana/uma-cyberpunk/issues/356): each wave meets the boards its own way | The fight | [definition §6](rpg/definition.md#each-wave) | Built |
| 5 | [#357](https://github.com/luismlorenzana/uma-cyberpunk/issues/357): the ledger before a capital | The place you run | [ship.md](ship.md#the-ledger) | Filed |
| 6 | [#358](https://github.com/luismlorenzana/uma-cyberpunk/issues/358): her habit at her station | The bigger mode | [bridge.md](bridge.md#her-habit-at-her-station) | Filed |

The first round's, all built: [#320](https://github.com/luismlorenzana/uma-cyberpunk/issues/320) the bridge on screen (the bigger mode),
[#321](https://github.com/luismlorenzana/uma-cyberpunk/issues/321) the docs agreeing (the fight),
[#322](https://github.com/luismlorenzana/uma-cyberpunk/issues/322) Operations that carry (the fight),
[#323](https://github.com/luismlorenzana/uma-cyberpunk/issues/323) the finales (the fight),
[#324](https://github.com/luismlorenzana/uma-cyberpunk/issues/324) twists (the fight),
[#325](https://github.com/luismlorenzana/uma-cyberpunk/issues/325) Morale's own numbers (bonds),
[#326](https://github.com/luismlorenzana/uma-cyberpunk/issues/326) the bridge's crew and bonds (the bigger mode),
[#327](https://github.com/luismlorenzana/uma-cyberpunk/issues/327) each ship her own way (the bigger mode),
[#328](https://github.com/luismlorenzana/uma-cyberpunk/issues/328) the rooms,
[#329](https://github.com/luismlorenzana/uma-cyberpunk/issues/329) the ship's stores,
[#330](https://github.com/luismlorenzana/uma-cyberpunk/issues/330) watches and ports (bonds),
[#331](https://github.com/luismlorenzana/uma-cyberpunk/issues/331) the Crew Book, the people aboard and the cutters, and
[#332](https://github.com/luismlorenzana/uma-cyberpunk/issues/332) planetary gathering (the place you run).

## Left to others

| What | Whose | Why |
|---|---|---|
| **The residents and the Steward as pack people** | The story lane, [#347](https://github.com/luismlorenzana/uma-cyberpunk/issues/347) | Their names, places aboard and the Steward's welcome are the book's |
| **Life's battery and flight-deck spots** | uma-platform, [#479](https://github.com/luismlorenzana/uma-platform/issues/479) | Life's map is shared; until then those two rooms open with nobody in them |
| **The book's other sorties; which Queens the finales put together** | Slice 3, [#227](https://github.com/luismlorenzana/uma-cyberpunk/issues/227) | They're the later acts', flown and fought on the rules already built |
| **The real 200 sheets** | uma-platform, [#276](https://github.com/luismlorenzana/uma-platform/issues/276) | The pack deals the golden sheet to whoever has none |

## Settled in the review

| Call | Why |
|---|---|
| **The bigger mode reads deep** | Its page has every number a sortie uses, each ship tuned and measured, and the first round's four gaps are built; what's left is variety between chapters and one more thing a Heroine brings |
| **The place you run reads precise, not deep** | The stores, the cutters and the gathering are specified to the number and measured, but the canon's "run the ship: the watch bill, the rooms, the residents" isn't yet a choice you make |
| **Posting comes first** | It's the place's biggest gap and the canon's own words for what the Captain does aboard, and the ledger and the residents build on it |
| **A patrol has no board below** | The deck's first sortie already sends a five down to the dry lock; a patrol is the bridge's own, so it doesn't repeat the ground's |
