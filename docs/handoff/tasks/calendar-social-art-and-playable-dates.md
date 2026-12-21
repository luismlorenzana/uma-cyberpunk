# Calendar art and playable dates

The Ranked Calendar and relationship profile use the same Dates catalogue. Ranked Story supplies
explicit routes with one or more port IDs, separate stay and decline flags and an optional morning.
The existing evening visits keep their own entry and saves. Edition uses the accepted date chapters
in the Captain’s Calendar and the Crew Book. Start date opens the exact port and chapter immediately.
Previously booked visits retain their normal opening route.

The ship deck and port entrance project crew from the native presence adapters. The scene catalog
uses stable actor, location, anchor and walking look IDs. Five published look IDs are expected,
and missing slots use the existing interaction with a native figure. Walking atlases are separate
from battle media. The social-art selector binds each catalog revision to the exact Story archive hash.
A picked date saves the immutable catalog digest and size, or the native fallback, at start.
A later partial delivery can select another catalog for that Story without changing open dates or memories.
Ranked uses exact authored speaker IDs for media and roster member IDs for native taps.
Edition media and taps use stable seat IDs. Authored anchors can target a specific actor.
Use scripts/art/social-media.ts with the reviewed catalog and expected selector generation after
approved images have been staged. No default date image is borrowed from another route.

## Installed acceptance

Campaign Edition at `/campaign/edition` is the production acceptance scope for the current calendar and relationship rollout. The signed UC43 book supplies 600 selectable dates, 200 personal nights, four local Prism signs and the shared Lark epilogue. The [Calendar and Morale route](../../technical/edition-calendar-morale.md) describes its live branches, archive recovery and the account gate at the ending. The current Base Art selection accounts for all 2,200 Edition slots.

Ranked remains playable at `/campaign` with its established companion profiles and saved scenes. Its current signed book has 100 legacy date profiles and zero accepted picker route rows. The existing guard requires new route IDs, exact venues and stable authored outcomes. Story must approve the arrival, separate stay and decline branches, and the morning or closure before a backfill can enter the picker. A Story review of a legacy profile does not approve a new picker placement.

## Pending approved presentation

- Obtain the five stable walking look IDs and their approved standard atlases from Platform, plus the exact actor and location placement map.
- Bind full expression images to the approved speaker, outfit, Neutral frame and Story consumer. Bind each date image to the approved date, participant, venue and beat.
- Run `pnpm exec tsx scripts/art/social-media.ts stage <catalog> <expected-generation>` against the exact archived release and the approved input. After readback, use the matching guarded `select` command. The shared renderer and native fallbacks are already deployed through [Cyberpunk #163](https://github.com/luismlorenzana/uma-cyberpunk/pull/163).

## Reviewed ending supplements

Edition’s Crew Book opens an approved personal ending after the named Act IV chapter and the same seat’s reviewed relationship milestone. The scene settles its own completion flag and creates a read-only memory. An open scene and its completed memory both read the exact archived release. The shared Lark epilogue still requires the six account Prism sides.

The optional `personal-endings.json` handback sits alongside `uc43.json` in the declared BOOK kit. Supply schema 1, the review date and reviewer in `accepted` and `by`, the exact `uc43Sha256`, and the `endings` rows. Each row gives `seat`, `chapter`, `sha256`, `title`, `standing` (`trusted` or `true-love`), `after` (the registered Act IV prerequisite), `milestone` and `milestoneFlag` (the approved relationship chapter and its accepted flag), and `scene` (the final decision scene). Bind the exact addresses with `resolved: { flag, path, epilogue }` and `deferred: { flag, path }`. Place the exact chapter JSON at `relationships/endings/<chapter>.json`. The named Act IV chapter goes in `needs`. The chosen branch records a resolution or a defer. A defer leaves the ending available and creates its own memory. The hosted selector and archive continuity checks apply to the resulting successor. For a predecessor with detached art, pack the successor with `--carry-current-art`. It verifies the exact hosted archive and its signed retirement scope before carrying eligible media. Use the current Standard Base Art or native fallback for detached placements, and rebind approved map assets to the verified successor’s Story manifest.

Ranked’s date catalogue requires the established Heart bond and overnight rank for that companion, together with the route’s own rank and port. Each complete branch must end in exactly one of its reviewed outcome flags. Only a stay opens a separately authored morning. The pinned pending release supplies the scene and venue on resume, and the settled receipt preserves them for replay.
