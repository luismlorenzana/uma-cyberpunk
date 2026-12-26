#!/usr/bin/env bash
set -euo pipefail

# uma-cyberpunk's cloud inside the shared `uma-rpg` project: the hosting site, the web app's sign-in, and the account that
# deploys them from GitHub. The old game's API, its database and its images were taken down on 25 December 2026, and their
# steps went with them: the new game's skeleton (uma-platform #273) adds its own.
#
# Every piece is described before it's created, and grants are re-applied as they are. Run it only when a packet says so,
# with the owner's login, never changing the active configuration:
#
#   CLOUDSDK_ACTIVE_CONFIG_NAME=default CLOUDSDK_CORE_PROJECT=uma-rpg bash infra/bootstrap.sh
#
# It never touches uma-rpg's or the other apps' pieces.

PROJECT_ID="${PROJECT_ID:-uma-rpg}"
REPOSITORY="luismlorenzana/uma-cyberpunk"
SITE="uma-cyberpunk"
POOL_ID="github-actions"
PROVIDER_ID="uma-cyberpunk"
DEPLOY_SA_ID="cyber-deploy"
DEPLOY_SA="${DEPLOY_SA_ID}@${PROJECT_ID}.iam.gserviceaccount.com"

export CLOUDSDK_CORE_PROJECT="${PROJECT_ID}"
PROJECT_NUMBER="$(gcloud projects describe "${PROJECT_ID}" --format='value(projectNumber)')"
POOL_NAME="projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${POOL_ID}"
PROVIDER_NAME="${POOL_NAME}/providers/${PROVIDER_ID}"

say() { echo "• $*"; }
ensure_sa() {
  if gcloud iam service-accounts describe "$1@${PROJECT_ID}.iam.gserviceaccount.com" >/dev/null 2>&1; then say "account $1 exists"
  else gcloud iam service-accounts create "$1" --display-name="$2" >/dev/null; say "created account $1"; fi
}
# The REST APIs gcloud lacks (Hosting sites, Firebase web apps, Auth's domains), as the owner, billed to this project.
rest() {
  curl --silent --show-error -H "Authorization: Bearer $(gcloud auth print-access-token)" \
    -H "x-goog-user-project: ${PROJECT_ID}" -H "Content-Type: application/json" "$@"
}

# --- 1. The deployer: Hosting, and service usage on the project --------------------------------------------------------
ensure_sa "${DEPLOY_SA_ID}" "Uma Cyberpunk deployer (GitHub Actions)"
for role in roles/firebasehosting.admin roles/serviceusage.serviceUsageConsumer roles/serviceusage.apiKeysViewer; do
  gcloud projects add-iam-policy-binding "${PROJECT_ID}" --member="serviceAccount:${DEPLOY_SA}" --role="${role}" \
    --condition=None >/dev/null
done

# --- 2. Deploy sign-in: this repo's main branch only, in the shared pool ------------------------------------------------
PROVIDER_FLAGS=(
  --location=global
  --workload-identity-pool="${POOL_ID}"
  --display-name="uma-cyberpunk main branch"
  --issuer-uri="https://token.actions.githubusercontent.com"
  --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref"
  --attribute-condition="assertion.repository == '${REPOSITORY}' && assertion.ref == 'refs/heads/main'"
)
if gcloud iam workload-identity-pools providers describe "${PROVIDER_ID}" --location=global --workload-identity-pool="${POOL_ID}" >/dev/null 2>&1; then
  gcloud iam workload-identity-pools providers update-oidc "${PROVIDER_ID}" "${PROVIDER_FLAGS[@]}" >/dev/null
  say "provider ${PROVIDER_ID} exists"
else
  gcloud iam workload-identity-pools providers create-oidc "${PROVIDER_ID}" "${PROVIDER_FLAGS[@]}" >/dev/null
  say "created provider ${PROVIDER_ID}"
fi
gcloud iam service-accounts add-iam-policy-binding "${DEPLOY_SA}" --role="roles/iam.workloadIdentityUser" \
  --member="principalSet://iam.googleapis.com/${POOL_NAME}/attribute.repository/${REPOSITORY}" >/dev/null

# --- 3. Site, web app and sign-in domain --------------------------------------------------------------------------------
HOSTING="https://firebasehosting.googleapis.com/v1beta1"
if [[ "$(rest -o /dev/null -w '%{http_code}' "${HOSTING}/projects/${PROJECT_ID}/sites/${SITE}")" == "200" ]]; then say "site ${SITE} exists"
elif [[ "$(rest -o /dev/null -w '%{http_code}' -X POST "${HOSTING}/projects/${PROJECT_ID}/sites?siteId=${SITE}" -d '{}')" == "200" ]]; then
  say "created site ${SITE}"
else
  SITE="${SITE}-lm"
  if [[ "$(rest -o /dev/null -w '%{http_code}' "${HOSTING}/projects/${PROJECT_ID}/sites/${SITE}")" != "200" ]]; then
    rest --fail -X POST "${HOSTING}/projects/${PROJECT_ID}/sites?siteId=${SITE}" -d '{}' >/dev/null
  fi
  say "the first name was taken: site ${SITE}"
fi
rest --fail -X PATCH "${HOSTING}/sites/${SITE}/config?updateMask=maxVersions" -d '{"maxVersions": 20}' >/dev/null
if rest --fail "https://firebase.googleapis.com/v1beta1/projects/${PROJECT_ID}/webApps" \
    | python3 -c 'import json,sys; sys.exit(0 if any(a.get("displayName")=="Uma Cyberpunk web" for a in json.load(sys.stdin).get("apps",[])) else 1)'; then
  say "web app Uma Cyberpunk web exists"
else
  rest --fail -X POST "https://firebase.googleapis.com/v1beta1/projects/${PROJECT_ID}/webApps" -d '{"displayName": "Uma Cyberpunk web"}' >/dev/null
  say "created web app Uma Cyberpunk web"
fi
# Auth's authorized domains: read the list and add to it, never replace it.
AUTH_CONFIG="https://identitytoolkit.googleapis.com/admin/v2/projects/${PROJECT_ID}/config"
DOMAINS="$(rest --fail "${AUTH_CONFIG}" | python3 -c 'import json,sys; print(json.dumps(json.load(sys.stdin).get("authorizedDomains",[])))')"
NEW_DOMAIN="${SITE}.web.app"
if python3 -c 'import json,sys; sys.exit(0 if sys.argv[2] in json.loads(sys.argv[1]) else 1)' "${DOMAINS}" "${NEW_DOMAIN}"; then
  say "domain ${NEW_DOMAIN} is authorized"
else
  BODY="$(python3 -c 'import json,sys; print(json.dumps({"authorizedDomains": json.loads(sys.argv[1]) + [sys.argv[2]]}))' "${DOMAINS}" "${NEW_DOMAIN}")"
  rest --fail -X PATCH "${AUTH_CONFIG}?updateMask=authorizedDomains" -d "${BODY}" >/dev/null
  say "authorized domain ${NEW_DOMAIN}"
fi

# --- 4. The repository variables ------------------------------------------------------------------------------------
echo
echo "GCP_PROJECT_ID=${PROJECT_ID}"
echo "WIF_PROVIDER=${PROVIDER_NAME}"
echo "DEPLOY_SA=${DEPLOY_SA}"
echo "HOSTING_SITE=${SITE}"
