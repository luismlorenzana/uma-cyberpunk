# uma-cyberpunk

A personal sci-fi tactics RPG for landscape play on the owner’s iPhone Home Screen. The installed Campaign Edition follows 200 playable Umas in 40 parties through their home systems, the Homestretch, ten-seat expeditions and the finale. The earlier ranked campaign, with 50 independent Uma routes, keeps its own book and save.

**Current development.** The first two parties, from first meeting to ending ([the issues](https://github.com/luismlorenzana/uma-cyberpunk/issues), in [the roadmap](https://github.com/luismlorenzana/uma-platform/blob/main/docs/ecosystem/roadmap.md)'s order). Start with the [edition design](docs/design/campaign-edition.md) or its [visual guide](docs/design/previews/campaign-edition.html). The [implementation roadmap](docs/design/edition-implementation-roadmap.md) has the live counts and the 21 packages it was built from. The [design handbook](docs/design/previews/edition-handbook.html), [progression atlas](docs/design/previews/edition-progression.html) and [mechanics audit](docs/design/previews/edition-mechanics.html) were written for the earlier 50-party edition.

## Layout

| Path | What |
|---|---|
| `apps/web` | `@cyber/web`: the Home Screen PWA (Vite, React 19, uma-kit), its save synced through the API |
| `apps/api` | `@cyber/api`: NestJS 11 behind uma-server's owner guard: `/api/health`, `/api/save`, `/api/master/…` |
| `packages/domain` | `@cyber/domain`: the game's rules and contracts (the save), pure, no I/O |
| `packages/battle` | `@cyber/battle`: the battle rules, a pure seeded reducer with no dependencies, the forecast, the AI, the scenario format and the golden replays |
| `scenarios/` | The simulator's and the sandbox's scenarios and their maps, stand-ins only |
| `scripts/` | The checks (size, private content, hosting site, icons, manual pages) with tests; `sim/battle.ts`, the simulator |
| `infra/bootstrap.sh`, `firebase.json` | The cloud in the `uma-rpg` project and the site ([infrastructure](docs/technical/infrastructure.md)) |
| `.github/workflows/deploy.yml` | Verify on every push and pull request; deploy on `main` |

## Where things are

| Path | What |
|---|---|
| [Issues](https://github.com/luismlorenzana/uma-cyberpunk/issues) | Start here: what's being built now, in the order [uma-platform's roadmap](https://github.com/luismlorenzana/uma-platform/blob/main/docs/ecosystem/roadmap.md) gives |
| [Edition design](docs/design/campaign-edition.md) | What is live, the play path, the four pillars and what comes next |
| [Ranked four-act game design](docs/design/campaign-rework.md) | Live-book recruitment, rehabilitation, planetary liberation, expeditions and finale |
| [Systems plan](docs/technical/four-act-campaign.md) | Graph, eligibility, ship context, ten-unit battles and fresh save |
| [Authoring and delivery contract](docs/design/campaign-art-delivery.md) | Coverage, assets, Story, review and publishing |
| [Earlier design](docs/design/concept.md) | Retired: it points to the story canon and the live design |
| [Visual style](docs/design/art-direction.md) | Approved art treatment and references |
| [docs/decisions.md](docs/decisions.md) | The decision log, from D1 |
| [docs/game/](docs/game/README.md) | The manual of the game as built, from CY3 |
| [AGENTS.md](AGENTS.md), [CLAUDE.md](CLAUDE.md) | How to work here |

## The other Uma repos

- **uma-platform:** the cross-game plan (`docs/architecture.md`, `roadmap.md`, `decisions.md`; this game is its Phase 10,
  P144), master data, the shared packages (uma-data, uma-kit, uma-work, uma-server, uma-art, uma-stage), the Uma Ranker
  with the franchise boards, and the Uma Platform app.
- **uma-quest:** the HD-2D travelers RPG. Its stage is now `@luismlorenzana/uma-stage`, whose parts this game's battle
  board builds on (TC10), and its wiring, save sync and story runner are what this game copies (the build plan).
- **uma-rpg:** the live party RPG. Its GCP project hosts uma-quest's, uma-farm's and the platform app's cloud, and is
  where this game's goes (TC11).
- **uma-farm** and **uma-racer:** the farm and the racer. Nothing is shared with them at the start (TC14).

## Reading the story

The book lives in the story home, the private sibling folder `uma-story`. In the sibling uma-platform checkout,
`node tools/story-viewer/sync.mjs pull` brings it and `node tools/story-viewer/serve.mjs` opens the story viewer at
http://127.0.0.1:4329. Signed in, the same viewer is at https://uma-platform.web.app/story. Verdicts live in the home.
