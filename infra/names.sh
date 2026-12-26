# The names of this game's cloud pieces, from its name in apps/api/game.env. Sourced by the scripts beside it.
# Every piece is in the shared project, and carries the label game=<game>.
GAME="$(sed -n 's/^GAME=//p' "$(dirname "${BASH_SOURCE[0]}")/../apps/api/game.env" | tr -d '\r')"
case "${GAME}" in
  farm) SHORT="farm"; TITLE="Uma Farm" ;;
  quest) SHORT="quest"; TITLE="Uma Quest" ;;
  cyberpunk) SHORT="cyber"; TITLE="Uma Cyberpunk" ;;
  *) echo "apps/api/game.env must name farm, quest or cyberpunk, not '${GAME}'" >&2; exit 1 ;;
esac
PROJECT_ID="${PROJECT_ID:-uma-rpg}"
REGION="us-central1"
IMAGES="${SHORT}"
CONTENT_BUCKET="uma-${GAME}-content"
SAVE_BUCKET="uma-${GAME}-saves"
RUNTIME_SA="${SHORT}-api-runtime@${PROJECT_ID}.iam.gserviceaccount.com"
DEPLOY_SA="${SHORT}-deploy@${PROJECT_ID}.iam.gserviceaccount.com"
PREVIEW_SA="${SHORT}-preview@${PROJECT_ID}.iam.gserviceaccount.com"
SITE="uma-${GAME}"
export CLOUDSDK_CORE_PROJECT="${PROJECT_ID}"

# One service a channel, so a build being tried out never answers for the game people play.
service_of() {
  case "$1" in
    prod) echo "${SHORT}-api" ;;
    dev) echo "${SHORT}-api-dev" ;;
    *) echo "The channel is dev or prod, not '$1'" >&2; return 1 ;;
  esac
}

# Production changes on the owner's yes and no other way, so everything that touches it asks for this first.
only_live() {
  if [[ "${GO_LIVE:-}" != yes ]]; then echo "Only the Go live workflow touches production, on the owner's yes" >&2; exit 1; fi
}

# How every service runs: nothing is up when nobody plays, and never more than one instance.
# The door is open to the internet, and the API's own guard lets in the owner's account and nobody else.
RUN_SETTINGS=(
  --region="${REGION}" --service-account="${RUNTIME_SA}" --min-instances=0 --max-instances=1 --cpu=1 --memory=512Mi
  --concurrency=40 --timeout=30s --labels="game=${GAME}" --allow-unauthenticated --quiet
)
