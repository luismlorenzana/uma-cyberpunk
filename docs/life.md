# Life on watch

Crew life is Cyberpunk's bond half (the canon's `games/cyberpunk/index.md`, "Four pillars"): the Captain's Calendar, the watch bill, the
Crew Book, meals, shore leave, dates, her nights and the wedding aboard. From `pages/duality.md`, `pages/bonds.md`, `games/cyberpunk/hub.md`,
`games/cyberpunk/player.md` and `games/cyberpunk/power.md`. Read this with [the day](https://github.com/luismlorenzana/uma-platform/blob/main/docs/life/definition.md)
(Life's shared road), [chapters](story.md), [the ship](ship.md) and [her ending](ending.md).

## The short answer

- **Life's road, on the ship's own calendar.** Visits, evenings, dates, festivals, tiers, the wedding and married life are Life's shared
  road; the calendar it runs on is the Captain's, from the pack.
- **Her bar is her Morale,** on Cyberpunk's own numbers: a little and often aboard, most ashore, and her night fills it. Operations
  draw it down, and what's lit between you does something in every fight and at her station on the bridge.
- **The watch bill decides who you see, and how:** on watch she can be lent a hand at her post; off watch, anything; ashore, an outing.
  Posts, swaps and port days change what time together gives.
- **The Crew Book is the ship's record** of who's aboard and what's between them.
- **Once she's dating you, a date's open every day,** aboard or ashore, and it ends in her night; her wedding is aboard, entered in the
  ship's log, and married life is shared quarters.

## The Captain's Calendar

The canon's calendar is Cyberpunk's own (`games/cyberpunk/hub.md`, "The Captain's Calendar"), and the game reads it whole from the pack
(`calendar/year`, through Life's `calendarOf` and `dateOf`): its names never come from the code.

| | What it holds | In play |
|---|---|---|
| **The year** | Four seasons of thirty days, 120 days, counted in Charter Years | The calendar heading, the watch bill's days and every date use it |
| **The day** | Three watches: two daylight watches, and the night | Life's day parts: a visit in each daylight watch, the evening and the night after |
| **The week** | Seven days, with a port on two of them | The ship puts in on the third and sixth weekdays (Life's `portOn`); shore leave is in a freed capital |
| **The festivals** | Four big ones from the pack, each with stalls and a dusk of its own | A whole day on Life's festival |
| **The Free Days** | One for each freed capital | Kept the day its chapter ends, or the next day that isn't a festival, a festival day every year after ("The Captain's own days") |
| **Open Channel** | One of the four | Every channel open ("The Captain's own days") |

Operations keep their own time: a mission never moves the calendar, and nor does a sortie or a patrol.

## One week

Life reads `calendar/year` when it opens the library. The calendar heading uses the count and starting offset in that piece. The same
calendar runs the day, the week, the watch bill, the festival notice and the port. Whoever visits her mates has a standing break in each
daylight watch, and two visits fit either break; only one visit per woman in daylight, even across the change of watch.

Opening a visit from the watch bill can set the day's destination, and the result stays open over the deck until the player continues.
Arrival spends the visit once. The phone week checks both the result and the calendar heading against a fresh pack.

| Where | When | What opens |
| --- | --- | --- |
| Deck plan → Watch bill | Both daylight watches | The seven days of duties, posts, residents and places: each day shows the residents too, at her post, resting from it, or at her own room's work |
| Watch bill → Exchange | Before the first watch ends | One swap a day between two crew on opposite shifts |
| Watch bill → Posts | Any time | One of the crew to each working room ([the ship](ship.md#posting-the-crew)) |
| Her room | Both off watch | A visit through Life, or her page when the visit is spent |
| Launch bay | Second watch on a port day | A ready boat lands at a free destination |
| Calendar | Every day | Promises and dates. The next port shows on the watch bill and today's Day; Life's Calendar takes no rows from a game, so showing it there is uma-life's ([uma-platform #542](https://github.com/luismlorenzana/uma-platform/issues/542)) |
| Festival | A whole day | A guest, her party or a solo visit, then stalls and the shared dusk choice |

The watch bill is the saved crew's seeded rotation, with the Captain's posts over it. Today's exchange trades the two assignments through
the first watch only, so a swap never rewrites the rest of the week. Visits check who's free again when
they're played, so a shortcut to a page can't spend time with someone working. Going ashore, viewing the bill, posting and moving about
cost no time.

## Morale aboard

Her romance bar is her Morale, her spirit for the next sortie: Operations draw it down, crew life tops it up a little, going ashore
more, and her night fills it (the canon's `games/cyberpunk/power.md`, "Morale", and `games/cyberpunk/index.md`, "Bonds → the fight").
Until 30 December it refilled exactly as in the other two games. Now this game passes Life its own numbers, once, as it starts
(uma-life's `tuneLife`, from [uma-platform #460](https://github.com/luismlorenzana/uma-platform/issues/460); `apps/web/src/morale.ts`),
and anything it leaves out is Life's shared number ([#325](https://github.com/luismlorenzana/uma-cyberpunk/issues/325)).

| Together aboard | Her bar | Life's shared | Why |
|---|---|---|---|
| **A talk** | +5 | 10 | A word at the hatch between watches: a little, and often |
| **A meal in the mess** | +10 each | 20 | The mess's ordinary meals, with up to three of them |
| **Supper** | +15 each | 25 | Up to four at the mess's table |
| **A hand on her watch** | +15 | 15 | Standing part of her watch with her, as anywhere |
| **Ashore on a port day** | +30 | 25 | Twice a week, and the most a day part aboard can give |
| **An evening out, a festival, a birthday** | +25 | 25 | As anywhere |
| **"Not tonight"** | +10 | 10 | As anywhere |
| **Her night** | Full | Full | Her Ember night fills it, as the canon has it |

**What the fighting costs** (definition section 11): a road 10, a first-act objective 15, and each board of an Operation's objective 25,
the same won or lost, and 20 more for Resonance. So a first-act chapter, its road and its objective, costs each of the five 25, and an
Operation's chapter (a capital's, a node's, a finale's) 35; on a pair's two linked boards the first five pay 35 and the second five 25
(`morale.test.ts`, `kinds.test.ts`). None of them empties a full bar; three Operations in a row do.

**The pace,** played by `morale.test.ts` through Life's own rules ([#411](https://github.com/luismlorenzana/uma-cyberpunk/issues/411)):
Life lets each of them be seen once by day, the crew go ashore only on a port day's second watch, and going ashore takes both of a watch's
visits. So among the five, this is what a day can hold:

| | Gives back, between the five | Pays for |
|---|---|---|
| **A busy watch day** | 120: two hands on watch, then a meal with the other three; nobody's left for a word at the hatch; supper with four | Most of a first-act chapter (25 each, 125): it takes a busy day and a little of the next |
| **A port day** | 55: ashore once, and an evening out | With a busy day, exactly an Operation's chapter (35 each, 175) |
| **A night** | One of them, full | Whoever you choose is the one who goes in strong |

A festival or a birthday with her gives 25, and "Not tonight" 10, as anywhere (held by the same test).

So Morale isn't the limit in the first act, and a careful week aboard keeps up with an Operation a week. From the capitals on, the
Captain's one night a day decides who goes into the next Operation lit: that's where bonds reach the fight here, and why the small
top-ups are smaller than the other games'.

## Watches and ports

The watch bill decided who you could see, and nothing else: a watch, a swap, a port day or shore leave never changed what she gained
([#330](https://github.com/luismlorenzana/uma-cyberpunk/issues/330)). Now each does, through what Life already counts (Life alone fills
her bar, and only with time together):

| | What it changes |
|---|---|
| **A watch** | She's at her post, and the one visit there is a hand: standing part of her watch with her, +15. A talk or a meal waits until she's off |
| **A post** | Posted to a room, she's there on Duty watch three days in four, where a hand finds her; on her day off she's free in the mess all day ([#353](https://github.com/luismlorenzana/uma-cyberpunk/issues/353), [the ship](ship.md#posting-the-crew)) |
| **A swap** | Whoever covers stands the watch, and can be lent a hand there; whoever's relieved is free in the mess for a meal (+10 each) |
| **A port day** | Going somewhere with her is going ashore: an outing (+30, both visits of the part) is only ashore, twice a week, so a port day is where crew life gives most |
| **Shore leave** | Only in a freed capital: until one's free, a port day's crew stay aboard, and an outing or a date ashore waits. Ashore, the market stocks the galley and buys kept parts, the café sits up to three for a meal, as any table does, and the quay's the way back aboard |

The rules are the roster's (`apps/web/src/roster.ts`), each refusal saying why:
- a visit to someone on watch that isn't a hand, and a hand to someone off watch, wherever the ship has her (`location` in
  `apps/web/src/ship/watch.ts`: Life's rotation, with the posts and today's swap over it);
- an outing aboard, and an outing or a date ashore with no shore leave (`shoreLeave` in `apps/web/src/ship/ship.ts`: a port day's second
  watch with a freed capital to put in at).

**A hand is played from the screen** ([#410](https://github.com/luismlorenzana/uma-cyberpunk/issues/410)). A visit to someone on watch
opens her door, with "Lend a hand", and the watch bill offers the same on each on-watch row: the one visit there, as Life's own hand goes
(`handFor`), and its result says what it gave. The swap reads the posts, so the bill never offers one the rule refuses.

**Life places the crew where the ship has them** ([uma-platform#513](https://github.com/luismlorenzana/uma-platform/issues/513), uma-life
5.13). The game passes Life `location` as it starts (`keepPlaces`, in `apps/web/src/ship/whereabouts.ts`), so everything Life places
follows the posts, today's swap and shore leave, not only the game's own screens:

| What of Life's | What it does now |
|---|---|
| **Its Visit** | Draws a posted woman at her post on Duty watch, with a hand, and on her day off free in the mess, with a meal. The swap's cover is on the bridge, and whoever she relieved is in the mess |
| **Its visit rule** | Ends a visit where she is, and "not in the same place" asks the same. Before a capital's freed, a port day's crew are aboard |
| **Who's where** | Lists everyone where the ship has her |
| **Its dates** | Offers a date ashore only on shore leave, and only to crew ashore that watch. A date ashore with someone Life left aboard is refused, in Life's own words |

The keeper gets only Life's state, so it reads the ship and the story from where they are now. Inside a command it's that command's
world (`within`, around the roster's rules), so a replay places everyone as the first time did. On a screen it's the running game, which
the day's screens pass each time they draw (`showing`, in `withChapters`). `location` itself starts from Life's own placement, so the
game's screens, which pass the bill they show, never read an older one.

## The Crew Book

The canon's record of who's aboard, and everything between them (`games/cyberpunk/hub.md`, "The ship"). It used only to count
missions; now it's a screen of its own, opened from the bridge ([#331](https://github.com/luismlorenzana/uma-cyberpunk/issues/331),
`apps/web/src/ship/CrewBook.tsx`):

- **Everyone aboard,** by party, with who's out on a cutter, and besides the parties the Steward and the residents.
- **The ties between them:** for each two of the crew, the missions they've fought together and the partner rank those make (2, 6 and
  12 missions: definition section 10), with what it does in every fight: joining each other's strikes in full, covering each other once
  a mission for nothing, and a move of their own. Sorties count as missions together (the bridge's page).

## The Captain's own days

The Captain's Calendar is Cyberpunk's own: four seasons of thirty days, three watches, Charter Years, its four big festivals and the Free
Days (`games/cyberpunk/hub.md`, "The Captain's Calendar"). The festivals are the pack's, each a whole day on Life's festival with its
own stalls and dusk.

| Day | When | What it does |
|---|---|---|
| **A Free Day** | Each system's: the day its capital's chapter ends is kept by the rules as Life hears the chapter's end, wherever the player is (`localDay`, the roster's `story/done`, Life's `life/keep-day`); when that day's a festival already, or another kept day holds it, the next day that isn't (the call: never lose a Free Day, [#412](https://github.com/luismlorenzana/uma-cyberpunk/issues/412)). Every year after it's a festival day of its own, on the watch bill and the calendar under the system's name from the pack | Built: a whole day's festival, as any other (`own-days.test.ts`) |
| **Open Channel** | The pack's `open-channel` festival (Signal 16 on the golden pack), one of the four; the year's second festival when the pack names none so | Every channel stays open ([#355](https://github.com/luismlorenzana/uma-cyberpunk/issues/355)): that day, a call with anyone you've met, aboard or not yet, whether or not her own channel has opened (`openChannel`, `contact` in `apps/web/src/ship/watch.ts`). What a call gives is Life's, as any day: only Life fills her bar |

- **The dusk is the pack's,** as every festival's: on Open Channel the ship names someone on it, in the book's words.

## Calls and nights

Her own channel opens at the end of her second part, as in `pages/bonds.md` (`contact` in `apps/web/src/ship/watch.ts`): waiting for her
party would strand the first player with nobody to call. Each call stays separate until the party gathers. Before boarding, friendship
grows over the channel, and further steps wait until the pair arrives; her page keeps her progress through the change. Nobody's on watch
ashore before she's aboard. On Open Channel, everyone you've met can be called.

Life owns the four evening lights and the calendar, including a date that carries into the night and the next morning. Plans,
invitations, both answers and the morning come from the pack, and a date needs her yes. A festival spends the whole day, even going
alone, and its dusk comes from the day's fair piece. **Her night fills her bar** (Life's `night`): the one thing that does, at once.

## Dates aboard

The canon's dates (`games/cyberpunk/hub.md`, "Dates aboard"), on Life's shared road:

| | |
|---|---|
| **When** | Once she's dating you, a date's open every day: the Date tab or the evening, each spending the second watch, after you confirm |
| **Where** | Aboard, in the ship's small rooms and her cabin, or ashore on shore leave; never on an operation: the roster refuses a date while a fight, a sortie or a chapter's scene is open |
| **How it ends** | In her night, which she starts, in her cabin or yours; the door closes, and a no is hers, with nothing lost (`notTonight`, Life's) |
| **What it gives** | Her night fills her Morale; a date that ends without one gives Life's shared points |

Date art is below: what she wears is the pack's, and a look grants no leave.

## The wedding and married life

The canon's wedding is aboard (`games/cyberpunk/hub.md`, "Dates aboard"); [her ending](ending.md) has the whole of it:

- **After five dates,** her next personal scene is the proposal and the ceremony, from her road. Her answer is her own, and the step is
  earned only when the story grants the last tier; a refusal leaves her road open.
- **The wedding is entered in the ship's log** with its day, on the pack's calendar (`logbook`, `apps/web/src/homeLife.ts`): every
  marriage openly, each with its own page, and no limit.
- **Married life is shared quarters:** a cabin for the two of you, her page there, her ending or another day, the next home scene in the
  pack's order, and a replay of any you've played, which never grants anything twice.
- **Each ending's conditions are her own:** a visit home and an ordinary evening stay open while her one named event is outstanding, and
  nobody else's road waits on it (`relationship.test.ts`).

## Date art

An available visit also opens the shared picker before spending the second watch.
Back returns to the visit. A first meeting, an occupied watch or a refused invitation
spends nothing through this control.

In the relationship pane the Date tab spends a full second watch only after confirmation.
Opening the tab is free. Both the tab and the evening use Life’s
DatePicker. Life owns the selection, preview and scene wardrobe. Keep the
activity number for the story, replies and morning. Only the pack can assign a reviewed
`dateLook` to it. A look grants no leave and changes no shift, invitation or plan.
Use the shared availability rules before showing an offer and again when starting it.
See uma-platform docs/ecosystem/contracts.md.

The five groups stay in Life's order. A group without an eligible activity stays
disabled. If more than one activity shares a preview, choose one within the group.
The activity number belongs to that subject. A start or reload does not count a
date. The invitation needs one explicit answer, and only a mutual stay schedules
the selected activity's morning.

Run `pnpm --filter web exec node scripts/check-date-art.mjs` for the synthetic fresh-save
check. The fixture exercises seven separate selectors through all three entry points,
including a blocked group, a missing picture and a refused start. It supplies no
release assignments.

## What holds it

| On this page | Held by |
|---|---|
| The calendar from the pack, the week, a festival to dusk, a visit, a channel evening, a date and her night | The playthrough's week on the phone, on the golden pack (`apps/web/scripts/week.mjs`) |
| Both weddings, the log and the replay links | The playthrough's week with `--endings`; `homeLife.test.ts` |
| Morale's own numbers | `morale.test.ts`; Uma Design's `bonds.fill` chart |
| A hand on watch, outings ashore and shore leave, a swap on opposite shifts, dates never on an operation, Open Channel, the Free Days | `watch.test.ts` |
| A hand from the on-watch door and the watch bill, at her post and covering a swap | `hand.test.tsx` |
| A post's hand and its day off | `posts.test.ts` |
| The Crew Book and its ties | `people.test.ts` |
| An ending's own conditions | `relationship.test.ts` |
| The perks in battle and at her station | `packages/rules/battle` (`bonds.test.ts`, `sortie-bonds.test.ts`) |
