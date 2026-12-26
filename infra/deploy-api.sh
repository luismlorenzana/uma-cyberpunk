#!/usr/bin/env bash
set -euo pipefail

# Puts an image on this game's API for one channel, then checks that it answers and stays shut to strangers:
#   ALLOWED_EMAIL=… bash infra/deploy-api.sh <image> <dev|prod> <commit>
# The deploy workflow runs it. `prod` is live.yml's alone.

# shellcheck source=names.sh
source "$(dirname "${BASH_SOURCE[0]}")/names.sh"
IMAGE="${1:?the image}"
CHANNEL="${2:?dev or prod}"
BUILD_ID="${3:?the commit}"
: "${ALLOWED_EMAIL:?the one account the API lets in}"
SERVICE="$(service_of "${CHANNEL}")"
if [[ "${CHANNEL}" == prod ]]; then only_live; fi

gcloud run deploy "${SERVICE}" --image="${IMAGE}" "${RUN_SETTINGS[@]}" \
  --set-env-vars="CHANNEL=${CHANNEL},CONTENT_BUCKET=${CONTENT_BUCKET},SAVE_BUCKET=${SAVE_BUCKET},ALLOWED_EMAIL=${ALLOWED_EMAIL},BUILD_ID=${BUILD_ID}"
URL="$(gcloud run services describe "${SERVICE}" --region="${REGION}" --format='value(status.url)')"

answer() { curl --silent --show-error --output /dev/null --write-out '%{http_code}' "$@"; }
HEALTH="$(curl --fail --silent --show-error --retry 10 --retry-delay 3 "${URL}/api/health")"
if [[ "${HEALTH}" != *"\"game\":\"${GAME}\""* || "${HEALTH}" != *"\"build\":\"${BUILD_ID}\""* ]]; then
  echo "The wrong build answers: ${HEALTH}" >&2
  exit 1
fi
for path in save content/stand-in.json; do
  if [[ "$(answer "${URL}/api/${path}")" != 401 ]]; then echo "/api/${path} is open to anyone" >&2; exit 1; fi
  # A bad token is a 401 and never a 500: Firebase has to load inside the image.
  if [[ "$(answer -H 'Authorization: Bearer not-a-token' "${URL}/api/${path}")" != 401 ]]; then echo "/api/${path} mishandles a bad token" >&2; exit 1; fi
done
echo "• ${SERVICE} runs ${BUILD_ID} at ${URL}"
