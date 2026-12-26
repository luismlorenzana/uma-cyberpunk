# This game's cloud

Everything is in the shared Google Cloud project `uma-rpg`, in `us-central1`, and carries the label `game=<game>`. The scripts
take the game's name from [game.env](../apps/api/game.env), so they're the same files in all three games.

| Piece | Name | Notes |
|---|---|---|
| **API** | Cloud Run `<short>-api` and `<short>-api-dev` | One for each channel, `prod` and `dev`. `<short>` is `farm`, `quest` or `cyber` |
| **Content** | `gs://uma-<game>-content` | The API reads `release/<channel>/` and nothing else |
| **Saves** | `gs://uma-<game>-saves` | `saves/<channel>/<account>.json.gz`. Every older copy is kept |
| **Runtime account** | `<short>-api-runtime` | Writes the save bucket, reads released content |
| **Deployer** | `<short>-deploy` | Pushes images, replaces the two services and deploys the site. Only `main` can be it |
| **Site** | `uma-<game>` | Its live address, and no other |
| **Images** | Artifact Registry `<short>` | The last 3 are kept |

## The scripts

| Script | What it does | Who runs it |
|---|---|---|
| [bootstrap.sh](bootstrap.sh) | Makes what's missing in the table above. It deletes nothing | On the owner's word only: it creates cloud pieces and changes grants |
| [site.sh](site.sh) | Makes what's around the site: the site, the web app's sign-in, and GitHub's one way in, from `main`, for the deployer. What's there is left as it is | On the owner's word only, after `bootstrap.sh` |
| [push-image.sh](push-image.sh) | Builds the API's image and pushes it | `live.yml`, once there's an API |
| [deploy-api.sh](deploy-api.sh) | Puts an image on one channel, then checks that the right build answers and that strangers get a 401 | `live.yml`, on `prod`, once there's an API |
| [deploy-web.sh](deploy-web.sh) | Puts the built game on its live site, then checks what answers | `live.yml` alone |

## What goes where, and when

| When | Where it goes | Its API and pack | By |
|---|---|---|---|
| **A pull request** | Nowhere. It's checked | None | `check.yml` |
| **A merge to `main`** | Nowhere. It's checked | None | `check.yml` |
| **Going live,** at each milestone's stop and at launch | The live site. It's tagged `live-<day>-<n>`, with notes from the pull requests since the last time | `<short>-api`, the `prod` pack, once there's an API | `live.yml`, by hand |
| **Going back** | The live site, on an earlier build | The same | `live.yml`, with that build's tag |

- **The game is built once a run,** and what was checked is what's deployed.
- **Production has one way in.** `live.yml` won't start without the owner's yes, in their words and with its day, and the scripts refuse
  `prod` and `live` from anywhere else.
- **A game can go live before it has an API.** Until `API_ENABLED` is `true` in the repository's variables, only the site goes up. The game
  plays its invented scene, saves on the device and says it's offline. It needs nothing that isn't in the cloud already: the site, the
  deployer and its way in from `main` have been there since the placeholder. After `bootstrap.sh`, set the variable, and the next time the
  API goes live first.
- **There's no staging and no preview** (the owner, 26 December): going live is the only deploy. `site.sh` prints the two variables it
  needs, `WIF_PROVIDER` and `DEPLOY_SA`, and both are set.
- **A Hosting right is for the whole project:** Firebase has none for one site. Only `main` can be the account that has it.

**The site still serves its placeholder** until `live.yml` first runs.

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
