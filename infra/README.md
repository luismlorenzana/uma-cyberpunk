# This game's cloud

Everything is in the shared Google Cloud project `uma-rpg`, in `us-central1`, and carries the label `game=<game>`. The scripts
take the game's name from [game.env](../apps/api/game.env), so they're the same files in all three games.

| Piece | Name | Notes |
|---|---|---|
| **API** | Cloud Run `<short>-api` | Once the game has one. `<short>` is `farm`, `quest` or `cyber` |
| **Content** | `gs://uma-<game>-content` | The API reads `release/<channel>/` and nothing else |
| **Saves** | `gs://uma-<game>-saves` | `saves/<channel>/<account>.json.gz`. Every older copy is kept |
| **Runtime account** | `<short>-api-runtime` | Writes the save bucket, reads released content |
| **Deployer** | `<short>-deploy` | Deploys the site, and the API once there is one. Only `main` can be it |
| **Site** | `uma-<game>` | The live site. There's no other |
| **Images** | Artifact Registry `<short>` | The last 3 are kept |

## The scripts

| Script | What it does | Who runs it |
|---|---|---|
| [bootstrap.sh](bootstrap.sh) | Makes what's missing in the table above. It deletes nothing | On the owner's word only: it creates cloud pieces and changes grants |
| [push-image.sh](push-image.sh) | Builds the API's image and pushes it | `live.yml` |
| [deploy-api.sh](deploy-api.sh) | Puts an image on the API, then checks that the right build answers and that strangers get a 401 | `live.yml` |
| [deploy-web.sh](deploy-web.sh) | Puts the built game on its site, with or without an API behind it, then checks what answers | `live.yml` |

## Going live

**Production is the only place there is.** A pull request and a merge to `main` run the check and deploy nothing. The owner plays the live
game, and every other check is ours, here and in CI.

| When | What | How |
|---|---|---|
| **Each milestone's stop, and launch** | `main` goes live. It's tagged `live-<day>-<n>`, with notes from the pull requests since the last time | `gh workflow run live.yml -f what=M1 -f owners_yes="…, 2027-01-31"` |
| **Going back** | An earlier build goes live again, and nothing's tagged | The same, with `-f back_to=live-2027-01-31-4` |

- **It has one way in.** `live.yml` won't start without the owner's yes, in their words and with its day, and the scripts refuse to run
  from anywhere else. No pull request has a way into the cloud.
- **A game goes live before it has an API.** Until `API_ENABLED` is `true` in the repository's variables, only the site goes up. The game
  plays its invented scene, saves on the device and says it's offline. It needs nothing that isn't in the cloud already: the site, the
  deployer and its way in from `main` have been there since the placeholder.
- **The API is a later yes of the owner's.** It's how the released packs reach a game. `bootstrap.sh` makes its pieces, then the variable
  turns it on, and the next time the API goes live first.

**Live since 26 December 2026,** at M1's stop (`live-2026-12-26-1`), as a site with no API.

Cloud Run's settings are in one place, [names.sh](names.sh): no instance while nobody plays, one at most, 1 CPU, 512 MB, 40
requests at once and 30 seconds each.

An older game's runtime account may still hold a wider grant on its content bucket, from before this script. Take that grant
away when the script first runs, so that "released content and nothing else" is true.

## What it costs

One person playing stays inside the free tier, which the whole project shares.

| Piece | Free each month | What one game uses |
|---|---|---|
| Cloud Run | 2 million requests, 180,000 CPU-seconds, 360,000 GB-seconds | A few thousand short requests |
| Cloud Storage | 5 GB in a US region, 5,000 writes, 50,000 reads | A save is about 100 KB zipped, so 1,000 kept copies are about 0.1 GB. Past the free 5 GB, a GB is about $0.02 a month |
| Firebase Hosting | 10 GB kept, 360 MB sent a day | A build is 1.4 MB, and the last 20 are kept. A first visit is about 1 MB |
| Artifact Registry | 0.5 GB | Three images of about 0.1 GB compressed for each game. Past the free 0.5 GB, a GB is $0.10 a month |
