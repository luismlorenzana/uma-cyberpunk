#!/usr/bin/env bash
set -euo pipefail

# Puts the built game (apps/web/dist) on its live site, then checks that it answers. It's live.yml's alone:
#   GO_LIVE=yes bash infra/deploy-web.sh live <commit>
# Without API_ENABLED=true the site goes up alone, and the game plays and saves on the device. The last line it prints is the address.
# Going back runs an older build's own copy of this from today's live.yml, so what it's called with never changes.

# shellcheck source=names.sh
source "$(dirname "${BASH_SOURCE[0]}")/names.sh"
only_live
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
[[ "${1:-}" == live ]] || { echo "It goes live and nowhere else, not to '${1:-}'" >&2; exit 1; }
BUILD_ID="${2:?the commit}"
if [[ "${API_ENABLED:-}" == true ]]; then BEHIND="${SERVICE}"; else BEHIND=""; fi
[[ -f "${ROOT}/apps/web/dist/index.html" ]] || { echo "There's no build in apps/web/dist: pnpm build" >&2; exit 1; }

# firebase.json sends /api to the game's own service. With none, /api is nobody's: it answers 404, which the game takes as being
# offline, and never the game's own page.
CONFIG="${ROOT}/.firebase.live.json"
trap 'rm -f "${CONFIG}"' EXIT
node -e '
  const { readFileSync, writeFileSync } = require("node:fs"), [from, to, site, behind] = process.argv.slice(1), config = JSON.parse(readFileSync(from, "utf8")), { hosting } = config
  if (hosting?.site !== site) throw new Error(`firebase.json is for ${hosting?.site}, and this game is ${site}`)
  if (hosting.public !== "apps/web/dist" || !hosting.rewrites?.some((r) => r.run)) throw new Error("firebase.json still serves the placeholder. Take the skeleton’s")
  if (!behind) hosting.rewrites = hosting.rewrites.filter((r) => !r.run).map((r) => (r.source === "**" ? { ...r, source: "!/@(api)/**" } : r))
  else if (hosting.rewrites.some((r) => r.run && r.run.serviceId !== behind)) throw new Error(`firebase.json sends /api somewhere that isn’t ${behind}`)
  writeFileSync(to, JSON.stringify(config))
' "${ROOT}/firebase.json" "${CONFIG}" "${SITE}" "${BEHIND}"

(cd "${ROOT}" && pnpm dlx firebase-tools@15.22.4 deploy --only "hosting:${SITE}" --project="${PROJECT_ID}" --config="${CONFIG}" --non-interactive) >&2
URL="https://${SITE}.web.app"

ask() { curl --silent --show-error --retry 10 --retry-delay 3 "$@"; }
code() { ask --output /dev/null --write-out '%{http_code}' "$1"; }
PAGE="$(ask --fail "${URL}/")"
[[ "${PAGE}" == *"<title>${TITLE}</title>"* ]] || { echo "${URL} isn't ${TITLE}" >&2; exit 1; }
HEAD="$(ask --head "${URL}/" | tr '[:upper:]' '[:lower:]')"
[[ "${HEAD}" == *"cache-control: no-cache"* ]] || { echo "${URL} would be kept by the browser, so a new version would never come" >&2; exit 1; }
if [[ -n "${BEHIND}" ]]; then
  HEALTH="$(ask --fail "${URL}/api/health")"
  [[ "${HEALTH}" == *"\"game\":\"${GAME}\""* && "${HEALTH}" == *"\"build\":\"${BUILD_ID}\""* ]] || { echo "Another build answers behind ${URL}: ${HEALTH}" >&2; exit 1; }
  [[ "$(code "${URL}/api/save")" == 401 ]] || { echo "${URL}/api/save is open to anyone" >&2; exit 1; }
elif [[ "$(code "${URL}/api/health")" != 404 ]]; then echo "Something answers at ${URL}/api, and there's no API" >&2; exit 1; fi
echo "• ${TITLE} is live" >&2
echo "${URL}"
