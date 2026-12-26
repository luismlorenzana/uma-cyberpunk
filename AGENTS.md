# AGENTS.md — guide for AI coding agents

uma-cyberpunk is a personal sci-fi tactics RPG, played on the owner's iPhone as a landscape Home Screen app. **It's
offline and restarting:** the site serves a placeholder, and the new game is built from the packets. Read this before
changing anything.

## Read first

1. Your GitHub issue, uma-platform's roadmap (`../uma-platform/docs/ecosystem/roadmap.md`) and its dispatch guide
   (`docs/ecosystem/dispatch.md` there): what's being built, in what order, and how to claim a packet. Every task is an
   [issue](https://github.com/luismlorenzana/uma-cyberpunk/issues) in this repo.
2. The creative canon (local only), in the private sibling workspace `../uma-canon`: the shared pages in `pages/` and
   this game's own canon in `games/cyberpunk/`. `content/story-authoring/CANON.md` (a link into the Cyberpunk book) says
   how to read it. Never commit or copy from either. Where a packet and the canon differ, the canon wins.
3. `docs/rpg/definition.md`: the battle spec.
4. `packages/rules/battle/README.md` and `harvest/README.md`: what the new game already has, and which packet takes each
   piece. The old game's code is gone, on purpose
   ([#218](https://github.com/luismlorenzana/uma-cyberpunk/issues/218) says why). The map of the whole workspace is
   uma-platform's `docs/ecosystem/README.md`.

## Hard rules

- **Original-game content never goes in git.**
  - Master data comes from uma-platform's private release, and test fixtures from `@luismlorenzana/uma-data/testing`.
  - Guest rosters, names, art and stories live in the ignored `content/` folder and private buckets only.
  - Screenshots showing original art stay local.
  - `scripts/check-private-content.test.mjs` runs in CI.
- **Don't push to `main`.** Work on `feat/<issue>-<slug>`, `fix/…` or `docs/…` and open a pull request. CI must pass.
- **Owner-authorized agent delivery:** use `gh` only for GitHub. After CI passes, merge the pull request and publish any
  needed uma-art release; no further owner approval is needed. Never bypass repository protection. Use worktrees outside
  `~/workspace`, and remove them after merging, preserving unfinished work.
- **Don't touch production infrastructure** unless your task says so: `.github/workflows/`, `infra/`, `firebase.json` and
  any production config. Run `infra/bootstrap.sh` only when a packet says so. GCP project `uma-rpg` also runs other apps: never touch their pieces.
- **Deployments require a normal merge.** A checked pull request's merge to `main` starts the deploy workflow, which
  verifies the code and deploys only the placeholder until the launch packet replaces it. If GitHub doesn't start or
  finish the deploy, report it and leave the placeholder in place. Never dispatch a manual production deploy, or publish
  through Cloud Run or Firebase directly.
- **Never import from uma-rpg, uma-racer, uma-quest or uma-farm.** Shared code comes from `@luismlorenzana/*`
  packages.
- **No server ever writes into a save.**
- **Write it in the doc it changes:** a rule change updates its spec page in the same commit. A packet's issue closes
  with the pull request that finishes it. There's no decision log: the commit says what changed and why.

## Commands

Node 22.18 or newer and pnpm 10. The `@luismlorenzana/*` packages come from GitHub Packages, so export
`NODE_AUTH_TOKEN=$(gh auth token)` before installing.

| Command | What |
|---|---|
| `pnpm install` | Install the workspace |
| `pnpm lint` | Type-check every package |
| `pnpm test` | The script checks (size, private content, hosting site, icons), then every package's Vitest |
| `pnpm build` | Build every package |
| `node scripts/make-icons.mjs <logo.png>` | Export the app's icons from the private approved logo |
| `node tools/story-viewer/serve.mjs` in `uma-platform` | The [Cyberpunk book](http://127.0.0.1:4329/#/books/cyberpunk) in the story viewer, from the story home (pull it first: `node tools/story-viewer/sync.mjs pull`); verdicts are the home's `reviews.json` |

The new game's app and its commands come with its scaffold
([#219](https://github.com/luismlorenzana/uma-cyberpunk/issues/219)). Nothing in `harvest/` is built or tested by these.

## Conventions

- TypeScript strict with `noUncheckedIndexedAccess`; Vitest next to the code; no network in tests.
- **Landscape throughout,** with 44 pt targets, safe areas and `h-dvh`.
- **Main JS ≤ 180 KB gzip.** The board and every scene load on demand.
- **Player-facing text is short:** labels, counts, buttons and plain empty states. Explanations go behind a help button.
- Conventional Commits; the body explains why.
