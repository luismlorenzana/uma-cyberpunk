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
