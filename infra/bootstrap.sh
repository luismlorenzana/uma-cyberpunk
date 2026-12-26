#!/usr/bin/env bash
set -euo pipefail

# Makes this game's cloud pieces for its API, in the shared project: two private buckets, the runtime account and its
# grants, the image repository, and a service for each channel. Safe to run again: it looks before it makes anything, and
# it deletes nothing. It costs next to nothing while nobody plays (README.md has the table).
#
# It creates cloud pieces and changes grants, so it runs on the owner's word only, with the owner's login, and never
# changes the active configuration:
#
#   CLOUDSDK_ACTIVE_CONFIG_NAME=default bash infra/bootstrap.sh

# shellcheck source=names.sh
source "$(dirname "${BASH_SOURCE[0]}")/names.sh"
say() { echo "• $*"; }

# --- 1. Buckets: private, versioned, one region. A write to a save leaves the older copy behind it. -------------
for bucket in "${CONTENT_BUCKET}" "${SAVE_BUCKET}"; do
  if gcloud storage buckets describe "gs://${bucket}" >/dev/null 2>&1; then say "bucket ${bucket} exists"
  else
    gcloud storage buckets create "gs://${bucket}" --location="${REGION}" --uniform-bucket-level-access --public-access-prevention >/dev/null
    say "created bucket ${bucket}"
  fi
  gcloud storage buckets update "gs://${bucket}" --versioning --update-labels="game=${GAME}" >/dev/null
done

# --- 2. The runtime account writes saves, and reads released content and nothing else in that bucket -------------
ensure_account() {
  if gcloud iam service-accounts describe "$1" >/dev/null 2>&1; then say "account $1 exists"
  else gcloud iam service-accounts create "${1%%@*}" --display-name="$2" >/dev/null; say "created account $1"; fi
}
ensure_account "${RUNTIME_SA}" "Uma ${GAME} API runtime"
ensure_account "${DEPLOY_SA}" "Uma ${GAME} deployer (GitHub Actions)"
gcloud storage buckets add-iam-policy-binding "gs://${SAVE_BUCKET}" --member="serviceAccount:${RUNTIME_SA}" \
  --role="roles/storage.objectUser" >/dev/null
# The bucket itself is in the condition so that a missing file answers 404. Without it Cloud Storage says 403.
gcloud storage buckets add-iam-policy-binding "gs://${CONTENT_BUCKET}" --member="serviceAccount:${RUNTIME_SA}" \
  --role="roles/storage.objectViewer" \
  --condition="expression=resource.type == \"storage.googleapis.com/Bucket\" || resource.name.startsWith(\"projects/_/buckets/${CONTENT_BUCKET}/objects/release/\"),title=released-content-only" >/dev/null
say "granted ${RUNTIME_SA} its saves and its released content"

# --- 3. Images: the last 3 are kept ------------------------------------------------------------------------------
if gcloud artifacts repositories describe "${IMAGES}" --location="${REGION}" >/dev/null 2>&1; then say "images ${IMAGES} exist"
else
  gcloud artifacts repositories create "${IMAGES}" --location="${REGION}" --repository-format=docker \
    --description="Uma ${GAME} API images" --labels="game=${GAME}" >/dev/null
  say "created images ${IMAGES}"
fi
POLICY_FILE="$(mktemp)"
trap 'rm -f "${POLICY_FILE}"' EXIT
cat > "${POLICY_FILE}" <<'JSON'
[
  { "name": "keep-last-3", "action": { "type": "Keep" }, "mostRecentVersions": { "keepCount": 3 } },
  { "name": "delete-older", "action": { "type": "Delete" }, "condition": { "olderThan": "86400s" } }
]
JSON
gcloud artifacts repositories set-cleanup-policies "${IMAGES}" --location="${REGION}" --policy="${POLICY_FILE}" --no-dry-run >/dev/null

# --- 4. A service for each channel, on Google's sample image until its first deploy, and the deployer's rights ----
gcloud artifacts repositories add-iam-policy-binding "${IMAGES}" --location="${REGION}" --member="serviceAccount:${DEPLOY_SA}" \
  --role="roles/artifactregistry.writer" >/dev/null
gcloud iam service-accounts add-iam-policy-binding "${RUNTIME_SA}" --member="serviceAccount:${DEPLOY_SA}" \
  --role="roles/iam.serviceAccountUser" >/dev/null
for channel in dev prod; do
  service="$(service_of "${channel}")"
  if gcloud run services describe "${service}" --region="${REGION}" >/dev/null 2>&1; then say "service ${service} exists"
  else
    gcloud run deploy "${service}" --image=us-docker.pkg.dev/cloudrun/container/hello "${RUN_SETTINGS[@]}" >/dev/null
    say "created service ${service}"
  fi
  gcloud run services add-iam-policy-binding "${service}" --region="${REGION}" --member="serviceAccount:${DEPLOY_SA}" \
    --role="roles/run.admin" >/dev/null
done
