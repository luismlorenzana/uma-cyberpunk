# This game's cloud

Everything is in the shared Google Cloud project `uma-rpg`, in `us-central1`, and carries the label `game=<game>`. The scripts
here, but for `site.sh`, take the game's name from [game.env](../apps/api/game.env), so they're the same files in all three games.

| Piece | Name | Notes |
|---|---|---|
| **API** | Cloud Run `<short>-api` and `<short>-api-dev` | One for each channel, `prod` and `dev`. `<short>` is `farm`, `quest` or `cyber` |
| **Content** | `gs://uma-<game>-content` | The API reads `release/<channel>/` and nothing else |
| **Saves** | `gs://uma-<game>-saves` | `saves/<channel>/<account>.json.gz`. Every older copy is kept |
| **Runtime account** | `<short>-api-runtime` | Writes the save bucket, reads released content |
| **Deployer** | `<short>-deploy` | Pushes images and replaces the two services |
| **Images** | Artifact Registry `<short>` | The last 3 are kept |

## The scripts

| Script | What it does | Who runs it |
|---|---|---|
| [site.sh](site.sh) | This game's own: the Hosting site, the web app's sign-in, and GitHub's way in for deploys. All of it exists already | Only when a packet says so |
| [bootstrap.sh](bootstrap.sh) | Makes what's missing in the table above. It deletes nothing | On the owner's word only: it creates cloud pieces and changes grants |
| [deploy-api.sh](deploy-api.sh) | Puts an image on one channel, then checks that the right build answers and that strangers get a 401 | The deploy workflow. `prod` is the launch workflow's alone |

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
| Artifact Registry | 0.5 GB | Three images of about 0.1 GB compressed for each game. Past the free 0.5 GB, a GB is $0.10 a month |
