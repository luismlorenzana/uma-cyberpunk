# Harvest

What the new game keeps from the old one but can't run yet, because the app it ran in is gone. **Nothing here is built,
type-checked or tested by CI.** A packet that takes a piece moves it into the new app and deletes its folder. This folder
is empty by launch ([#231](https://github.com/luismlorenzana/uma-cyberpunk/issues/231)).

| Folder | What it is | Taken by |
|---|---|---|
| [rpg/](rpg/README.md) | The Hangar, and the fight from the bridge | [#225](https://github.com/luismlorenzana/uma-cyberpunk/issues/225) and [#226](https://github.com/luismlorenzana/uma-cyberpunk/issues/226) |

The fights on the ground were here too, until [the app](../apps/web/src/battle/README.md) took them. The rules all of them play are a
package of their own, with its tests in CI: [packages/rules/battle](../packages/rules/battle/README.md).
