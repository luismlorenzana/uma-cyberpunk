# Harvest

What the new game keeps from the old one but can't run yet, because the app it ran in is gone. **Nothing here is built,
type-checked or tested by CI.** A packet that takes a piece moves it into the new app and deletes its folder. This folder
is empty by launch ([#231](https://github.com/luismlorenzana/uma-cyberpunk/issues/231)).

| Folder | What it is | Taken by |
|---|---|---|
| [rpg/](rpg/README.md) | The fights on screen: the board, the bridge, the Hangar and three missions | [#223](https://github.com/luismlorenzana/uma-cyberpunk/issues/223), then [#225](https://github.com/luismlorenzana/uma-cyberpunk/issues/225) and [#226](https://github.com/luismlorenzana/uma-cyberpunk/issues/226) |

The game's entry into the shared shell was here too, until [the app](../apps/web/README.md) took it. The rules these screens play aren't here: they're a real package with its tests in CI,
[packages/rules/battle](../packages/rules/battle/README.md).
