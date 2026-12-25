# AGENTS.md — guide for AI coding agents

uma-cyberpunk is a personal sci-fi tactics RPG, played on the owner's iPhone as a landscape Home Screen app. Read this before changing anything.

## Read first

1. Your GitHub issue (every task is an [issue](https://github.com/luismlorenzana/uma-cyberpunk/issues), in the order [uma-platform's roadmap](https://github.com/luismlorenzana/uma-platform/blob/main/docs/ecosystem/roadmap.md) gives), the [full edition implementation roadmap](docs/design/edition-implementation-roadmap.md) and the [campaign edition design](docs/design/campaign-edition.md). The [edition design handbook](docs/design/previews/edition-handbook.html) has the detailed gameplay and delivery reference. A packet still being worked is quoted in its issue.
2. For the edition, read the [edition frame](docs/technical/edition-frame.md) and [Act I integration](docs/technical/edition-wave-one.md). For the installed ranked campaign, read the [four-act design](docs/design/campaign-rework.md) and [systems plan](docs/technical/four-act-campaign.md).
3. [Game manual](docs/game/README.md) for rules and screens already built. Old release evidence was retired on 25 December 2026.
4. Decisions, append-only, and the cross-game plan in uma-platform `docs/architecture.md`.
5. For Story or Art, use the [authoring contract](docs/design/campaign-art-delivery.md), [art direction](docs/design/art-direction.md) and the active authoring packet.
6. The creative canon (local only), in the private sibling workspace `../uma-canon`: the shared pages in `pages/` and
   this game's own canon in `games/cyberpunk/`. `content/story-authoring/CANON.md` (a link into the Cyberpunk book) says
   how to read it. Never commit or copy from either. The map of the whole workspace is uma-platform's
   `docs/ecosystem/README.md`.

## Hard rules

- **Original-game content never goes in git.**
  - Master data comes from uma-platform's private release, and test fixtures from `@luismlorenzana/uma-data/testing`.
  - Guest rosters, names, art and stories live in the ignored `content/` folder and private buckets only.
  - Screenshots showing original art stay local.
  - `scripts/check-private-content.test.mjs` runs in CI.
- **Don't push to `main`.** Work on `feat/…`, `fix/…` or `docs/…` and open a pull request. CI must pass.
- **Owner-authorized agent delivery:** use `gh` only for GitHub. After CI passes, merge the pull request and publish any
  needed uma-art release; no further owner approval is needed. Never bypass repository protection. Use worktrees outside
  `~/workspace`, and remove them after merging, preserving unfinished work.
- **Don't touch production infrastructure** unless your task says so: `.github/workflows/`, `infra/`, `firebase.json`,
  `.env.production` and `apps/api/Dockerfile`. If this game joins GCP project `uma-rpg`, never touch the other
  apps' pieces there.
- **Never import from uma-rpg, uma-racer, uma-quest or uma-farm.** Shared code comes from `@luismlorenzana/*`
  packages. Code taken from a game is copied at a recorded commit, with its tests.
- **No logs to append:** there's no decision log. A call goes into the design doc it changes, and the commit says what
  changed and why. A finished packet is deleted in the commit that finishes it.

## Commands

Node 22+ and pnpm 10. The `@luismlorenzana/*` packages come from GitHub Packages, so export
`NODE_AUTH_TOKEN=$(gh auth token)` before installing.

| Command | What |
|---|---|
| `pnpm install` | Install the workspace |
| `pnpm lint` | Type-check every package |
| `pnpm test` | The script checks (size, private content), then every package's Vitest |
| `pnpm build` | Build everything; the web build ends with the 180 KB size check |
| `pnpm api` | The API on :8121, auth off (`AUTH_MODE=disabled`) |
| `pnpm web` | The web app on :5214, `/api` proxied to :8121 |
| `pnpm sim all --seeds 500` | The battle simulator: every scenario in `scenarios/`, AI against AI; the report goes to the ignored `sim/out/` (`--compare <report.json>` for a before-and-after) |
| `pnpm docs:update` | Rewrites the manual's live tables and its desktop pages |
| `node tools/story-viewer/serve.mjs` in `uma-platform` | The [Cyberpunk book](http://127.0.0.1:4329/#/books/cyberpunk) in the story viewer. The book is in the story home, `../uma-story/books/cyberpunk/book/` (pull it first: `node tools/story-viewer/sync.mjs pull`); verdicts are the home's `reviews.json`. |
| `pnpm stories:import-cast` | Installs the neutral canon handoff for the current edition |

The preview pane starts both from `.claude/launch.json` (`cyber-api`, `cyber-web`). To try the guard locally, run the
built API with `ALLOWED_EMAIL` set and no `AUTH_MODE`.

**Deployments require a normal merge.** Use a checked pull request and let the resulting qualifying push to `main`
start GitHub Actions. That workflow verifies the code before deploying and checks both the API and web app. If GitHub
does not start or complete the deploy, report the failure and keep the live release in place. Never dispatch a manual
production deploy or publish the app directly through Cloud Run or Firebase. See `docs/technical/infrastructure.md`.
`infra/bootstrap.sh` provisions infrastructure and is separate from application releases.

## Conventions

- TypeScript strict with `noUncheckedIndexedAccess`; Vitest next to the code; no network in tests.
- **Landscape throughout,** with 44 pt targets, safe areas and `h-dvh`.
- **Player-facing text is short:** labels, counts, buttons and plain empty states. Explanations go behind a help button.
- Conventional Commits; the body explains why.
