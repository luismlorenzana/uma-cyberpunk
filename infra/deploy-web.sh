#!/usr/bin/env bash
set -euo pipefail

# Puts the built game (apps/web/dist) on its site, then checks that it answers:
#   GO_LIVE=yes bash infra/deploy-web.sh live <commit>          the game people play: live.yml's alone. Without API_ENABLED=true the
#                                                              site goes up alone, and the game plays and saves on the device
# There's no staging and no preview. The last line it prints is the address.

# shellcheck source=names.sh
source "$(dirname "${BASH_SOURCE[0]}")/names.sh"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FIREBASE="firebase-tools@15.22.4"
[[ "${1:-}" == live ]] || { echo "It only goes live, not to '${1:-}'" >&2; exit 1; }
only_live
BUILD_ID="${2:?the commit}"
SERVICE=""
if [[ "${API_ENABLED:-}" == true ]]; then SERVICE="$(service_of prod)"; fi
[[ -f "${ROOT}/apps/web/dist/index.html" ]] || { echo "There's no build in apps/web/dist: pnpm build" >&2; exit 1; }

# With an API, /api is its service. With none, /api is nobody's: it answers 404, which the game takes as being offline, and never the
# game's own page.
CONFIG="${ROOT}/.firebase.live.json"
trap 'rm -f "${CONFIG}"' EXIT
node -e '
  const { readFileSync, writeFileSync } = require("node:fs"), [from, to, site, serviceId] = process.argv.slice(1), config = JSON.parse(readFileSync(from, "utf8"))
  if (config.hosting?.site !== site) throw new Error(`firebase.json is for ${config.hosting?.site}, and this game is ${site}`)
  const api = config.hosting.rewrites?.filter((r) => r.run) ?? []
  if (!api.length || config.hosting.public !== "apps/web/dist") throw new Error("firebase.json still serves the placeholder. Take the skeleton’s")
  if (serviceId) for (const rewrite of api) rewrite.run.serviceId = serviceId
  else config.hosting.rewrites = config.hosting.rewrites.filter((r) => !r.run).map((r) => (r.source === "**" ? { ...r, source: "!/@(api)/**" } : r))
  writeFileSync(to, JSON.stringify(config))
' "${ROOT}/firebase.json" "${CONFIG}" "${SITE}" "${SERVICE}"

(cd "${ROOT}" && pnpm dlx "${FIREBASE}" deploy --only "hosting:${SITE}" --project="${PROJECT_ID}" --config="${CONFIG}" --non-interactive) >&2
URL="https://${SITE}.web.app"

ask() { curl --silent --show-error --retry 10 --retry-delay 3 "$@"; }
ask --fail "${URL}/" | grep -q "<title>${TITLE}</title>" || { echo "${URL} isn't ${TITLE}" >&2; exit 1; }
ask --head "${URL}/" | grep -qi '^cache-control: no-cache' || { echo "${URL} would be kept by the browser, so a new version would never come" >&2; exit 1; }
# The API is this very build, and shut to strangers.
if [[ -z "${SERVICE}" ]]; then
  [[ "$(ask --output /dev/null --write-out '%{http_code}' "${URL}/api/health")" == 404 ]] || { echo "Something answers at ${URL}/api, and there's no API" >&2; exit 1; }
else
  HEALTH="$(ask --fail "${URL}/api/health")"
  [[ "${HEALTH}" == *"\"game\":\"${GAME}\""* && "${HEALTH}" == *"\"build\":\"${BUILD_ID}\""* ]] || { echo "Another build answers behind ${URL}: ${HEALTH}" >&2; exit 1; }
  [[ "$(ask --output /dev/null --write-out '%{http_code}' "${URL}/api/save")" == 401 ]] || { echo "${URL}/api/save is open to anyone" >&2; exit 1; }
fi
echo "• ${TITLE} is live" >&2
echo "${URL}"
