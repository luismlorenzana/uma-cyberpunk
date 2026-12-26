# AGENTS.md — guide for AI coding agents

uma-cyberpunk is a personal sci-fi tactics RPG, played on the owner's iPhone as a landscape Home Screen app. **It's
going live a milestone at a time:** the site serves a placeholder until the first one, and the new game is built from the
packets. Read this before changing anything.

## Read first

1. Your GitHub issue, uma-platform's roadmap (`../uma-platform/docs/ecosystem/roadmap.md`) and its dispatch guide
   (`docs/ecosystem/dispatch.md` there): what's being built, in what order, and how to claim a packet. Every task is an
   [issue](https://github.com/luismlorenzana/uma-cyberpunk/issues) in this repo.
2. The creative canon (local only), in the private sibling workspace `../uma-canon`: the shared pages in `pages/` and
   this game's own canon in `games/cyberpunk/`. `content/story-authoring/CANON.md` (a link into the Cyberpunk book) says
   how to read it. Never commit or copy from either. Where a packet and the canon differ, the canon wins.
3. The spec page of the system you're changing, in `docs/`. The battle's is `docs/rpg/definition.md`.
4. `apps/web/README.md`, `packages/rules/battle/README.md` and `harvest/README.md`: what the new game already has, and
   which packet takes what's left. The old game's code is gone, on purpose
   ([#218](https://github.com/luismlorenzana/uma-cyberpunk/issues/218) says why). The map of the whole workspace is
   uma-platform's `docs/ecosystem/README.md`.

## Hard rules

- **Original-game content never goes in git.**
  - Master data comes from uma-platform's private release, and test fixtures from `@luismlorenzana/uma-data/testing`.
  - Guest rosters, names, art and stories live in the ignored `content/` folder and private buckets only.
  - Screenshots showing original art stay local.
  - `scripts/check-private-content.test.mjs` runs in CI.
- **Owner-private art is off limits:** never open, search or describe it. The full rule is in uma-art-authoring's
  `AGENTS.md`.
- **A shared library's version is uma-engine's list's.** `scripts/versions.test.mjs` fails when one drifts: raise it in
  uma-platform first.
- **Don't push to `main`.** Work on `feat/<issue>-<slug>`, `fix/…` or `docs/…` and open a pull request. CI must pass.
- **Owner-authorized agent delivery:** use `gh` only for GitHub. After CI passes, merge the pull request and publish any
  needed uma-art release; no further owner approval is needed. Never bypass repository protection. Use worktrees outside
  `~/workspace`, and remove them after merging, preserving unfinished work.
- **Don't touch production infrastructure** unless your task says so: `.github/workflows/`, `infra/`, `firebase.json` and
  any production config. Run `infra/site.sh` or `infra/bootstrap.sh` only when a packet says so. GCP project `uma-rpg` also
  runs other apps: never touch their pieces.
- **A merge deploys nothing yet.** `check.yml` puts pull requests and `main` on addresses of their own only once
  `STAGING_ENABLED` is set. Production is `live.yml`'s alone: the coordinating session starts it at a milestone's stop, on the
  owner's yes ([what goes where](infra/README.md#what-goes-where-and-when)). Never start it yourself, or publish through Cloud
  Run or Firebase directly.
- **Never import from uma-rpg, uma-racer, uma-quest or uma-farm.** Shared code comes from `@luismlorenzana/*`
  packages.
- **No server ever writes into a save.**
- **Write it in the doc it changes:** a rule change updates its spec page in the same commit. A packet's issue closes
  with the pull request that finishes it. There's no decision log: the commit says what changed and why.

## Commands

Node 22, at 22.18 or later, and pnpm 10. Without Node 22, pnpm brings it, a command at a time:
`pnpm --config.use-node-version=22.24.0 run test`. The `@luismlorenzana/*` packages come from GitHub Packages, so export
`NODE_AUTH_TOKEN=$(gh auth token)` before installing.

| Command | What |
|---|---|
| `pnpm install` | Install the workspace |
| `pnpm dev` | The app on http://127.0.0.1:5214, with its API on 8121. Alone, the app says it's offline and plays on |
| `pnpm lint` | Type-check every package, and read every word a player could see (`apps/web/scripts/check-words.mjs`) |
| `pnpm test` | The script checks (size, versions, private content, hosting site, icons), then every package's Vitest |
| `pnpm build` | Build the app, check its first load against the budget, and play it in Chrome against [one feel](https://github.com/luismlorenzana/uma-platform/blob/main/docs/ux.md) (`apps/web/scripts/check-feel.mjs`). Then play it from its title as a person would, against [the first ten minutes](https://github.com/luismlorenzana/uma-platform/blob/main/docs/ux.md#the-playthrough) (`check-play.mjs`) |
| `node scripts/make-icons.mjs <logo.png>` | Export the app's icons from the private approved logo |
| `node tools/story-viewer/serve.mjs` in `uma-platform` | The [Cyberpunk book](http://127.0.0.1:4329/#/books/cyberpunk) in the story viewer, from the story home (pull it first: `node tools/story-viewer/sync.mjs pull`); verdicts are the home's `reviews.json` |

Nothing in `harvest/` is built or tested by these.

## Conventions

- TypeScript strict with `noUncheckedIndexedAccess`; Vitest next to the code; no network in tests.
- **Landscape throughout,** with 44 pt targets, safe areas and `h-dvh`.
- **The first load is 180 KB gzip at most.** The board, the rules and every scene load on demand. `pnpm build` checks it, and
  `LAZY_MODULES` in `scripts/check-size.mjs` names what may never be in it.
- **Player-facing text is short:** labels, counts, buttons and plain empty states. Explanations go behind a help button.
- Conventional Commits; the body explains why.
