# The entry into the shared shell

This game's side of the shell all three games share: sign-in, its words, and what it plugs in. It's the starting point for
the scaffold ([#219](https://github.com/luismlorenzana/uma-cyberpunk/issues/219)) and one of the three that
[uma-platform #278](https://github.com/luismlorenzana/uma-platform/issues/278) builds the new shell from. It comes from pull
request 185, which was never merged.

## What's here

| File | What it is | Follows |
|---|---|---|
| `NextGame.tsx` | Sign-in and the kit's gates, then the shell, on a landscape stage | [Contracts](https://github.com/luismlorenzana/uma-platform/blob/main/docs/ecosystem/contracts.md) |
| `settings.ts` | This game's words, and its parts in order: Life, the fights, the stand-in pictures | The same, and the canon's `games/cyberpunk/index.md`, "For writers" |
| `firebase-config.ts`, `env.production` | The sign-in all three apps share. These values are public by design; the server's own check is the security | [AGENTS.md](../../AGENTS.md) |
| `next.test.tsx` | A new game, her first scene, a reload in the middle, and the end | Contracts |
| `friends-only.test.ts` | A Heroine the content marks as not courted gets no courting picture, whatever's asked for | The canon's `pages/heroines.md`, "The lines" |
| `icons/` | The app's approved emblem at each size, from `scripts/make-icons.mjs` | — |

**The look** isn't here: the shell's Cyberpunk theme is uma-engine's `themes/cyberpunk.css`, and Life's is uma-life's.

Both tests passed on 26 December 2026 with uma-engine 0.3.1, uma-life 0.5.1, uma-kit 0.19.0, uma-stand-in-art 0.2.1 and
jsdom 26.1.0.

## What to change as it's taken

- **Names.** [uma-platform #271](https://github.com/luismlorenzana/uma-platform/issues/271) renames `NextApp`, `useNext` and
  `playFirstScene`. Nothing in the new game says "next".
- **Keep the friends-only guard when its names change.** uma-engine's `main` already calls it `restrictsCourtship`, and
  uma-stand-in-art 1.0.0 `courtshipRestricted`. `settings.ts` must go on passing it, and its test comes along with it.
- **`env.production` is `.env.production`** in the app's folder. The auth domain is the site's own, so signing in works from
  the Home Screen.

## What wasn't kept

| From | Piece | Why |
|---|---|---|
| Pull request 185 | The API's `/next` routes and its content folder | uma-platform [#274](https://github.com/luismlorenzana/uma-platform/issues/274) and [#276](https://github.com/luismlorenzana/uma-platform/issues/276) replace both. One thing to remember there: an account that can't list a bucket gets 403, not 404, for a file that isn't there yet |
| Pull request 185 | The library versions test | The skeleton brings its own ([uma-platform #273](https://github.com/luismlorenzana/uma-platform/issues/273)) |
| `feat/next-life-and-stand-ins` | The longer friends-only test | It read a list uma-life no longer has. uma-life tests the rule itself now |
