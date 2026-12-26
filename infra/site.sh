#!/usr/bin/env bash
set -euo pipefail

# Makes the pieces around this game's site, in the shared project: the site, the web app's sign-in, and GitHub's way in for the
# account that deploys. bootstrap.sh makes the API's pieces and goes first. Safe to run again: it looks before it makes anything,
# adds to lists and never replaces them, and deletes nothing.
#
# It creates cloud pieces and changes grants, so it runs on the owner's word only, with the owner's login, and never changes the
# active configuration:
#
#   CLOUDSDK_ACTIVE_CONFIG_NAME=default bash infra/site.sh

# shellcheck source=names.sh
source "$(dirname "${BASH_SOURCE[0]}")/names.sh"
say() { echo "• $*"; }
REPOSITORY="luismlorenzana/uma-${GAME}"
POOL="github-actions"
PROVIDER="${PROVIDER:-uma-${GAME}}"
POOL_NAME="projects/$(gcloud projects describe "${PROJECT_ID}" --format='value(projectNumber)')/locations/global/workloadIdentityPools/${POOL}"
# What gcloud has no command for: Hosting's sites, Firebase's web apps and sign-in's domains.
rest() {
  curl --silent --show-error -H "Authorization: Bearer $(gcloud auth print-access-token)" -H "x-goog-user-project: ${PROJECT_ID}" \
    -H "Content-Type: application/json" "$@"
}

# --- 1. The account that deploys. It has the API's rights from bootstrap.sh. ---
if gcloud iam service-accounts describe "${DEPLOY_SA}" >/dev/null 2>&1; then say "account ${DEPLOY_SA} exists"
else gcloud iam service-accounts create "${DEPLOY_SA%%@*}" --display-name="${TITLE} deploys (GitHub Actions)" >/dev/null; say "created account ${DEPLOY_SA}"; fi
for role in roles/firebasehosting.admin roles/serviceusage.serviceUsageConsumer; do
  gcloud projects add-iam-policy-binding "${PROJECT_ID}" --member="serviceAccount:${DEPLOY_SA}" --role="${role}" --condition=None >/dev/null
done

# --- 2. GitHub's one way in: from main, as the deployer. A pull request has none. One that's there is left exactly as it is. ---
if gcloud iam workload-identity-pools providers describe "${PROVIDER}" --location=global --workload-identity-pool="${POOL}" >/dev/null 2>&1; then say "way in ${PROVIDER} exists"
else
  gcloud iam workload-identity-pools providers create-oidc "${PROVIDER}" --location=global --workload-identity-pool="${POOL}" --display-name="${PROVIDER}" \
    --issuer-uri="https://token.actions.githubusercontent.com" --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref" \
    --attribute-condition="assertion.repository == '${REPOSITORY}' && assertion.ref == 'refs/heads/main'" >/dev/null
  say "created way in ${PROVIDER}"
fi
gcloud iam service-accounts add-iam-policy-binding "${DEPLOY_SA}" --role="roles/iam.workloadIdentityUser" \
  --member="principalSet://iam.googleapis.com/${POOL_NAME}/attribute.repository/${REPOSITORY}" >/dev/null
say "main deploys as ${DEPLOY_SA%%@*}"

# --- 3. The site, the web app and sign-in's domain ---------------------------------------------------------------------
HOSTING="https://firebasehosting.googleapis.com/v1beta1"
if [[ "$(rest -o /dev/null -w '%{http_code}' "${HOSTING}/projects/${PROJECT_ID}/sites/${SITE}")" == 200 ]]; then say "site ${SITE} exists"
else rest --fail -X POST "${HOSTING}/projects/${PROJECT_ID}/sites?siteId=${SITE}" -d '{}' >/dev/null; say "created site ${SITE}"; fi
rest --fail -X PATCH "${HOSTING}/sites/${SITE}/config?updateMask=maxVersions" -d '{"maxVersions": 20}' >/dev/null
APPS="https://firebase.googleapis.com/v1beta1/projects/${PROJECT_ID}/webApps"
if rest --fail "${APPS}" | node -e 'let all = ""; process.stdin.on("data", (d) => { all += d }).on("end", () => process.exit((JSON.parse(all).apps ?? []).some((a) => a.displayName === process.argv[1]) ? 0 : 1))' "${TITLE} web"; then say "web app ${TITLE} web exists"
else rest --fail -X POST "${APPS}" -d "{\"displayName\": \"${TITLE} web\"}" >/dev/null; say "created web app ${TITLE} web"; fi
SIGN_IN="https://identitytoolkit.googleapis.com/admin/v2/projects/${PROJECT_ID}/config"
# The list is every app's in the project, so it's read and added to. Nothing's sent when it's all there.
MORE="$(rest --fail "${SIGN_IN}" | node -e 'let all = ""; process.stdin.on("data", (d) => { all += d }).on("end", () => { const have = JSON.parse(all).authorizedDomains; if (!Array.isArray(have)) { console.error("Sign-in gave no list of domains, so it’s left alone"); process.exit(1) } if (!have.includes(process.argv[1])) console.log(JSON.stringify({ authorizedDomains: [...have, process.argv[1]] })) })' "${SITE}.web.app")"
if [[ -n "${MORE}" ]]; then rest --fail -X PATCH "${SIGN_IN}?updateMask=authorizedDomains" -d "${MORE}" >/dev/null; say "people can sign in on ${SITE}.web.app"
else say "sign-in knows ${SITE}.web.app"; fi

# --- 4. The repository's variables ----------------------------------------------------------------------------------------
echo
echo "WIF_PROVIDER=${POOL_NAME}/providers/${PROVIDER}"
echo "DEPLOY_SA=${DEPLOY_SA}"
