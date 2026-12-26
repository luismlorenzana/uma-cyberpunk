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
| **Previewer** | `<short>-preview` | Puts a pull request on an address of its own. It has Hosting and nothing else |
| **Site** | `uma-<game>` | Its live address, `staging`, and `pr-<n>` for each open pull request |
| **Images** | Artifact Registry `<short>` | The last 3 are kept |

## The scripts

| Script | What it does | Who runs it |
|---|---|---|
| [bootstrap.sh](bootstrap.sh) | Makes what's missing in the table above. It deletes nothing | On the owner's word only: it creates cloud pieces and changes grants |
| [site.sh](site.sh) | Makes what's around the site: the site, the web app's sign-in, and GitHub's two ways in: `main`'s for the deployer, and pull requests' for the previewer. What's there is left as it is | On the owner's word only, after `bootstrap.sh` |
| [push-image.sh](push-image.sh) | Builds the API's image and pushes it | The workflows |
| [deploy-api.sh](deploy-api.sh) | Puts an image on one channel, then checks that the right build answers and that strangers get a 401 | The workflows. `prod` is `live.yml`'s alone |
| [deploy-web.sh](deploy-web.sh) | Puts the built game on a preview, on staging or live, with `/api` on that channel's service, then checks what answers | The workflows. `live` is `live.yml`'s alone |

## What goes where, and when

| When | Where it goes | Its API and pack | By |
|---|---|---|---|
| **A pull request** | An address of its own for a week, and a comment that says where. One from a fork gets none | Staging's | `check.yml` |
| **A merge to `main`** | The `staging` address | `<short>-api-dev`, the `dev` pack | `check.yml` |
| **Going live,** at each milestone's stop and at launch | The live site. It's tagged `live-<day>-<n>`, with notes from the pull requests since the last time | `<short>-api`, the `prod` pack, once there's an API | `live.yml`, by hand |
| **Going back** | The live site, on an earlier build | The same | `live.yml`, with that build's tag |

- **The game is built once a run,** and what was checked is what's deployed.
- **Production has one way in.** `live.yml` won't start without the owner's yes, in their words and with its day, and the scripts refuse
  `prod` and `live` from anywhere else.
- **A game can go live before it has an API.** Until `API_ENABLED` is `true` in the repository's variables, only the site goes up. The game
  plays its invented scene, saves on the device and says it's offline. It needs nothing that isn't in the cloud already: the site, the
  deployer and its way in from `main` have been there since the placeholder. After `bootstrap.sh`, set the variable, and the next time the
  API goes live first.
- **Nothing deploys until `STAGING_ENABLED` is `true`** in the repository's variables. Without it the check is only a check. `site.sh` prints
  that and the rest: `WIF_PROVIDER`, `DEPLOY_SA`, `PREVIEW_WIF_PROVIDER` and `PREVIEW_SA`. `ALLOWED_EMAIL` is there already.
- **A staging or preview address can be opened by anybody who has it.** It holds the game and no story: every pack, picture and save is
  behind the API, which lets in the owner's account and nobody else. Without signing in it plays the invented scene.
- **Staging goes quiet after a month with no merge,** and comes back with the next one.
- **A Hosting right is for the whole project:** Firebase has none for one site. So whoever can push a branch here could deploy any of the
  project's sites. That's the owner and the owner's sessions.

**A game that still serves its placeholder:** take the skeleton's `firebase.json` and `check.yml`, and delete `deploy.yml` in the same
pull request, or the two will take turns with the live site. The live site keeps the placeholder until `live.yml` first runs.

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
