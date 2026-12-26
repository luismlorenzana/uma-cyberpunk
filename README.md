# uma-cyberpunk

A personal sci-fi tactics RPG for landscape play on the owner's iPhone Home Screen: a ship's life, and tactical battles
across five systems.

**Where it stands (25 December 2026): offline, and restarting.** https://uma-cyberpunk.web.app serves a placeholder that
clears any old copy from a device. Both old apps (the ranked campaign and the installed edition), their server and their
saves are gone, and nothing old is supported. The new game is built from the shared canon and the packets in
[the issues](https://github.com/luismlorenzana/uma-cyberpunk/issues), in the waves
[uma-platform's roadmap](https://github.com/luismlorenzana/uma-platform/blob/main/docs/ecosystem/roadmap.md) gives.
[The dispatch guide](https://github.com/luismlorenzana/uma-platform/blob/main/docs/ecosystem/dispatch.md) says how a
session takes one.

## Where things are

| Path | What |
|---|---|
| [Issues](https://github.com/luismlorenzana/uma-cyberpunk/issues) | **Start here:** the packets, wave by wave |
| [docs/rpg/definition.md](docs/rpg/definition.md) | The battle spec: the new game's missions, rigs, foes and the ship |
| [apps/placeholder/](apps/placeholder/README.md) | What the site serves until the launch packet replaces it |
| [AGENTS.md](AGENTS.md), [CLAUDE.md](CLAUDE.md) | How to work here |

## The old game, until the harvest

The rest of the tree is the old game: `apps/web`, `apps/api`, `packages/domain`, `packages/battle`, `packages/rpg`, `scenarios/`,
`sim/`, `scripts/`, `infra/`, and every doc outside `docs/rpg/` (`docs/design/`, `docs/technical/`, `docs/game/`). It
stays only until the harvest ([#218](https://github.com/luismlorenzana/uma-cyberpunk/issues/218)) keeps what passes its
four-part test, in `packages/rules` and `harvest/`, and deletes the rest. Read it as prior art, never as the spec. The
draft pull requests [#185](https://github.com/luismlorenzana/uma-cyberpunk/pull/185) and
[#192](https://github.com/luismlorenzana/uma-cyberpunk/pull/192) are harvest sources: never merge them.

## The other Uma repos

- **uma-platform:** the shared libraries (uma-data, uma-kit, uma-stage, uma-server, uma-art and the rest), the Uma
  Platform app, the tools and the cross-game roadmap.
- **uma-farm** and **uma-quest:** the other two games, restarting the same way.
- **uma-canon** and **uma-story:** private sibling folders, not git: the shared canon and the three books.
- uma-rpg, uma-racer and uma-puzzle are dormant.

## Reading the story

The book lives in the story home, the private sibling folder `uma-story`. In the sibling uma-platform checkout,
`node tools/story-viewer/sync.mjs pull` brings it and `node tools/story-viewer/serve.mjs` opens the story viewer at
http://127.0.0.1:4329. Signed in, the same viewer is at https://uma-platform.web.app/story. Verdicts live in the home.
