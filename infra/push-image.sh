#!/usr/bin/env bash
set -euo pipefail

# Builds this game's API image and pushes it, and prints its name: bash infra/push-image.sh <commit>
# It needs NODE_AUTH_TOKEN, which only has to read GitHub Packages.

# shellcheck source=names.sh
source "$(dirname "${BASH_SOURCE[0]}")/names.sh"
IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${IMAGES}/api:${1:?the commit}"
cd "$(dirname "${BASH_SOURCE[0]}")/.."
gcloud auth configure-docker "${REGION}-docker.pkg.dev" --quiet >&2
docker build -f apps/api/Dockerfile --secret id=packages,env=NODE_AUTH_TOKEN -t "${IMAGE}" . >&2
docker push "${IMAGE}" >&2
echo "${IMAGE}"
