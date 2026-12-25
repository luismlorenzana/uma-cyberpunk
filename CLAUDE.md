# uma-cyberpunk — working notes for Claude

- Before working here, read the cross-game plan in the sibling repo: `../uma-platform/docs/architecture.md`,
  `docs/ecosystem/roadmap.md` and `docs/decisions.md` (also on GitHub at `luismlorenzana/uma-platform`). uma-cyberpunk is uma-platform's
  Phase 10 (P144).
- **Start with your issue.** Every task is an [issue](https://github.com/luismlorenzana/uma-cyberpunk/issues), in the order [uma-platform's roadmap](https://github.com/luismlorenzana/uma-platform/blob/main/docs/ecosystem/roadmap.md) gives.
  [D87’s four-act design](docs/design/campaign-rework.md) sets the game direction. Use [the systems plan](docs/technical/four-act-campaign.md),
  your issue and the current manual. Earlier TC, BP and SB material supplies implementation history.
- **Story, General Art, Character Art and Sprite Art have distinct delivery lanes.** Use the
  [authoring contract](docs/design/campaign-art-delivery.md) and current workstream packets. All named Story and art material stays private.
- **The [game manual](docs/game/README.md) records actual behavior.** Update it when a packet ships.
- **This game stands alone:** its own save, rules and economy (uma-platform P2, P3). It reads master data from
  uma-platform by stable IDs only, and never imports from uma-rpg, uma-racer, uma-quest or uma-farm at runtime.
- Shared changes (master data schema, shared packages such as `uma-kit` and `uma-stage`, original art) happen in a
  uma-platform session as a request
  ([change protocol](https://github.com/luismlorenzana/uma-platform/blob/main/docs/change-protocol.md)), never a fork
  here.
- **Original-game content never goes in git:** no master data, names, Uma art, guest-franchise rosters or art, or
  stories.
  - Stories are private, in the ignored `content/` and a private bucket once the cloud exists (TC13).
  - Uma sprites derive from original art, so they're private too: they live in master data's private release, never in
    uma-art or git. Guest heroines from other franchises follow the same rule (TC7).
  - Check `git status` before every commit. `scripts/check-private-content.test.mjs` runs in CI.
- **Deliver through a branch and PR.** Use Conventional Commits and verify CI. Prior role-specific push and art assignment notes are superseded by the [repo instructions](AGENTS.md) and four-act contracts.

## Where a session may read

- **Read only the eight Uma folders,** side by side in the workspace: uma-farm, uma-quest, uma-cyberpunk,
  uma-platform, uma-canon, uma-story, uma-art-authoring and uma-story-authoring. Nothing else in the workspace (the
  dormant uma-rpg, uma-racer and uma-puzzle included) and nothing else on the computer: not the home folder, Desktop,
  Documents, Downloads or another drive. Claude Code's own session files (scratchpad, plans, this project's tool
  results) stay open, and a git worktree of one of the eight counts as that folder.
- **Never read commit history,** in any repo: no `git log`, `git show`, `git blame`, `git reflog`, `git rev-list` or
  `git cat-file`, no old file versions (`git show <rev>:<path>`, `git diff HEAD~3`, `git checkout <ref> -- <path>`),
  nothing under `.git/`, and no GitHub commit lists, on the web or through `gh api`. See current work with
  `git status`, `git diff` and branch names, and a pull request's change with `gh pr diff`.
- **Both are enforced.** `.claude/hooks/guard.mjs` runs before every file, shell and web tool. It refuses a path
  outside the eight folders, a history command, a Ranker folder and an owner-private folder, and `.claude/settings.json`
  denies the history commands as well. A refusal is final: don't reach the same thing another way. If a task truly
  needs something outside, tell the owner. The guard's source and tests are uma-platform's `tools/claude-guard/`, and
  `node tools/claude-guard/install.mjs` there copies it into all eight folders.

## Story canon

- The three Uma games share one creative canon, in the private sibling workspace `../uma-canon` (not a git repo), kept
  by the **Uma Story Canon** session: the shared pages in `pages/`, and this game's own canon in `games/cyberpunk/`. Each
  page says how things are now; there's no decision log and no numbered calls. Read it in the canon viewer:
  `node tools/canon-viewer/serve.mjs` in uma-platform, then http://127.0.0.1:4328. If `../uma-canon` is missing or stale, `node tools/canon-viewer/sync.mjs pull` in uma-platform brings it from its
  bucket. Signed in anywhere: https://uma-platform.web.app/canon.
- The books live in the story home, the private sibling folder `../uma-story` (not git), kept in
  `gs://uma-platform-content/uma-story/`: never committed here. This game's book has its own session (Uma Cyberpunk Story).
  `node tools/story-viewer/sync.mjs pull` in uma-platform brings it (before work), `push` sends a change (after). Read it
  in the story viewer, `node tools/story-viewer/serve.mjs` in uma-platform, then http://127.0.0.1:4329/#/books/cyberpunk,
  or signed in anywhere at https://uma-platform.web.app/story.
- Locally, `content/story-authoring/` links to this game's book, `../uma-story/books/cyberpunk/`. It holds `README.md`
  and `BOOK.json` (every path), `CANON.md` (where the canon is and how to read it) and the book. The game never reads the
  home at run time: it plays the releases it compiles from the book and publishes to its own bucket. The book's gate runs
  from here: `node --import tsx ../uma-story/books/cyberpunk/book/kit/ne-check.mjs`.
- Read Cyberpunk's own canon before working on a story-facing system (combat, calendar, dates, romance, roster labels).
  Cite a canon page by its path, such as `games/cyberpunk/power.md`; never copy canon or story text into this repo.
- The map of every repo, path, session and release route is uma-platform's `docs/ecosystem`: locally,
  `../uma-platform/docs/ecosystem/README.md`.

## Autonomy: what you do without asking

The owner gave every session full autonomy to commit, publish and deploy (2026-11-08). Do the work end to end:
- **Commit on the approved branch and open a pull request** (Conventional Commits). Watch CI with
  `gh run watch <id> -R luismlorenzana/uma-cyberpunk --exit-status` and fix failing verification on the branch.
- **Write packets ahead:** a phase's packets before it starts, from the concept. Then work them in order, flag each done
  (delete it, add a Done row) and log its D-decision.
- **Merge your own pull requests,** and review ChatGPT's with must-fixes only. Take a ChatGPT code packet that blocks you.
- **Sibling repos** sit beside this one in the workspace: the other seven Uma folders (see Where a session may read).
  Read them freely. Change one only for a step a packet names, following that repo's CLAUDE.md.

**Ask in one line, then do it yourself:**
- creating or deleting cloud resources, or changing IAM, beyond what a packet already lists, with a free-tier cost
  table;
- making anything public: a repo, a bucket, a URL to private data.

**Never:** change the active gcloud account, type credentials into a sign-in page, or commit original-game content.

## How the owner works

- **No open questions:** decide with a recommendation when a sensible default exists, and log it.
- **Plain answers:** answer the literal question first. Prefer the smallest fix over a redesign, and use a task table
  when work spreads.
- **Scope:** build the owner's spec literally, with no inherited filters. Deferred topics are discussion only.
- **The owner runs nothing:** never hand them a command. Their steps are only what needs their hands: a review, a play, a
  console entry with no API. Ask for one in one line, with the link.
- **Reviews and status messages:**
  - list every HTML page and doc as a clickable link;
  - present every call (its id and one line), not highlights.
- **Docs:** clear, visual, full depth, each with a desktop HTML page.
- **Lean assets:** features first, and the cheapest art that looks fine; no heavy pipelines.
- **Cloud cost up front:** a free-tier cost table whenever a cloud resource is added.
- **Production saves** (from CY3): never move `save.account.updatedAt`, never write into a save from a server, and a
  stale server date means stop and ask. These come from uma-rpg's 2026-10-30 incident, where a hand grant wiped unsynced
  progress.

## Building and running

The workspace's commands are in `AGENTS.md`; `.claude/launch.json` starts the API (`cyber-api`, :8121), the web app
(`cyber-web`, :5214); the owner reads and judges the story in **the story viewer** (`node tools/story-viewer/serve.mjs` in
uma-platform, :4329/#/books/cyberpunk), beside the other two books. The preview pane can't screenshot WebGL: once the board arrives (CY7), check scenes headless through
`?debug` and `step()` or on a canvas fallback, or ask the owner for a phone check. Never validate in the iOS Simulator
(uma-platform P60).

**Never change the active gcloud account.** When the cloud exists (CY2), scope every command with
`CLOUDSDK_ACTIVE_CONFIG_NAME=default CLOUDSDK_CORE_PROJECT=uma-rpg`, and never run `gcloud config set`. Never type
credentials into sign-in pages.
