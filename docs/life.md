# Life on watch

Sources are `pages/duality.md`, `pages/bonds.md`, `games/cyberpunk/hub.md` and
`games/cyberpunk/player.md`. Read this with [the day](https://github.com/luismlorenzana/uma-platform/blob/main/docs/life/definition.md),
[chapters](story.md) and [the ship](ship.md).

## The shared calendar

Conditions belong to individual endings. A home visit and an ordinary evening stay available while the one named event is outstanding. Shared Life checks the actual invitation separately from the activity. See `apps/web/src/relationship.test.ts` and the shared contracts in Platform.

## One week

Life reads `calendar/year` when it opens the library. The calendar heading uses the count
and starting offset in that piece (games/cyberpunk/hub.md). Use the same calendar for the day,
the week, the watch bill, the festival notice and the port. The pilot who visits her
mates has a standing break in each daylight watch. Two visits fit either break.
Only one visit per woman in daylight, even across the change of watch.

Opening a visit from the watch bill can set the day's destination. Keep the result open
over the deck until the player continues. Arrival spends the visit once. The phone week
checks both the result and the calendar header against a fresh pack.

| Where | When | What opens |
| --- | --- | --- |
| Deck plan → Watch bill | Both daylight watches | The seven days of duties, residents and places |
| Watch bill → Exchange | Before the first watch ends | One swap per day between two crew on opposite shifts |
| Her room | Both off watch | A visit through Life, or her page when the visit is spent |
| Launch bay | Second watch on a port day | A ready boat lands at a free destination |
| Calendar | Every day | Promises, dates and the next port |
| Festival | A whole day | A guest, her party or a solo visit, then stalls and the shared dusk choice |

The watch bill is the saved crew's seeded rotation. Today’s exchange trades the two
assignments through the first watch only. Tomorrow's crew can rely on the posted bill
because a swap never rewrites the rest of the week. A private watch stays private.
Visits check availability again when played, so a shortcut to a page cannot spend
time with someone working. Going ashore, viewing the bill and moving about cost no time.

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

**What the fighting costs** (definition section 11): a road 10, a first-act objective 15, and an Operation's 25, the same won or lost,
and 20 more for Resonance. So a first-act chapter, its road and its objective, costs each of the five 25, and an Operation's chapter
(a capital's, a node's, a finale's) 35. None of them empties a full bar; three Operations in a row do.

**The pace,** held by `morale.test.ts` with the numbers the game passes:

| | Gives back, between the five | Pays for |
|---|---|---|
| **A busy watch day** | 125: two hands on watch, a meal with three, a word at the hatch, and supper with four | A first-act chapter (25 each) |
| **A port day** | 85: ashore twice, and an evening out | With a busy day, an Operation's chapter (35 each, 175) |
| **A night** | One of them, full | Whoever you choose is the one who goes in strong |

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
| **Shore leave** | The market stocks the galley and buys kept parts, the café sits up to four for a meal, and the quay's the way back aboard |

The rules are the roster's (`apps/web/src/roster.ts`): a visit to someone on watch that isn't a hand is refused, and so is an outing
aboard, each saying why. The watch bill offers a hand to whoever's on watch.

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
| **A Free Day** | Each system's: the day its capital's chapter ends is kept (`localDay`, Life's `life/keep-day`), and every year after it's a festival day of its own, on the watch bill and the calendar under the system's name from the pack | Built: a whole day's festival, as any other |
| **Open Channel** | Signal 16, one of the four big festivals | Every channel stays open ([#355](https://github.com/luismlorenzana/uma-cyberpunk/issues/355)): that day, a call with anyone you've met, aboard or not yet, whether or not her own channel has opened (`openChannel`, `contact` in `apps/web/src/ship/watch.ts`). What a call gives is Life's, as any day: only Life fills her bar |

- **The dusk is the pack's,** as every festival's: on Open Channel the ship names someone on it, in the book's words.

## Calls and nights

Her individual channel opens at the end of her second part, as in `pages/bonds.md`.
Waiting for party chat would strand the starting player with nobody to call.
Keep each call separate until the party gathers. Nobody is on watch ashore before
arrival. Before boarding, friendship can grow over the channel. Further steps wait
until the pair arrives. The same page keeps her progress through the change.

Life owns the four evening lights and the calendar, including a date that carries
into night and the following morning. A port date uses shore leave, and an evening
back aboard uses the ship. Plans, invitations, both answers and the morning come
from the pack. A date needs her agreement. A festival spends the whole day, even
when going alone. Its dusk action comes from the day's fair piece. Local holidays
follow a system's liberation in the later campaign.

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
