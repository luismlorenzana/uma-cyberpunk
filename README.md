# uma-cyberpunk

A personal sci-fi tactics RPG for landscape play on the owner's iPhone Home Screen: a ship's life, and tactical battles
across five systems.

**Where it stands: live, a milestone at a time.** https://uma-cyberpunk.web.app has been the new game since M1's stop on
26 December 2026: the title to a won fight, with an invented story. It changes only at a milestone's stop
([how](infra/README.md#going-live)). Both old apps (the ranked campaign and the installed edition), their server and their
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
| [apps/web/](apps/web/README.md) | The new game, as an app you install. [The fight's page](apps/web/src/battle/README.md) says how its screen works |
| [apps/api/](apps/api/) | Its API: sign-in, saves and released content |
| [packages/rules/](packages/rules/README.md) | Its rules, pure and tested. [The battle's page](packages/rules/battle/README.md) says what's built of the spec |
| [harvest/](harvest/README.md) | The Hangar's and the bridge's screens, kept from the old game, waiting for the packets that take them |
| [infra/](infra/README.md) | Its cloud pieces, and what they cost |
| [apps/placeholder/](apps/placeholder/README.md) | What the site served until the game went live. Nothing uses it now |
| [scripts/](scripts/) | The checks CI runs, and the icon maker |
| [AGENTS.md](AGENTS.md), [CLAUDE.md](CLAUDE.md) | How to work here |

```bash
NODE_AUTH_TOKEN=$(gh auth token) pnpm install
pnpm lint && pnpm test && pnpm build
pnpm dev            # http://127.0.0.1:5214, with the API on 8121
```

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
