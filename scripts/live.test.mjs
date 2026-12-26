// Production has one way in: live.yml, started by hand with the owner's yes, onto this game's own site. The project hosts other apps too.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url))), read = (path) => readFileSync(join(root, path), 'utf8')
const flows = Object.fromEntries(readdirSync(join(root, '.github/workflows')).map((name) => [name, read(`.github/workflows/${name}`)]))
/** What starts a workflow: the keys under `on:`. */
const starts = (flow) => [...(/\non:\n((?:[ \t].*\n|\n)+)/.exec(flow)?.[1] ?? '').matchAll(/^ {2}(\w+):/gm)].map((m) => m[1])

test('the site is this game’s own, and what’s on it is the game', () => {
  const game = /^GAME=(\w+)/m.exec(read('apps/api/game.env'))[1], { hosting } = JSON.parse(read('firebase.json'))
  assert.equal(hosting.site, `uma-${game}`)
  assert.equal(hosting.public, 'apps/web/dist')
})
test('going live is started by hand, on main, and asks for the owner’s yes', () => {
  assert.deepEqual(starts(flows['live.yml']), ['workflow_dispatch'])
  assert.match(flows['live.yml'], /if: github\.ref == 'refs\/heads\/main'/)
  assert.match(flows['live.yml'], /owners_yes:\n(?: {8}.*\n)*? {8}required: true/)
})
test('nothing else can go live, and nothing goes round the scripts that ask', () => {
  assert.deepEqual(starts(flows['check.yml']), ['push', 'pull_request'])
  for (const [name, flow] of Object.entries(flows)) {
    if (name !== 'live.yml') assert.doesNotMatch(flow, /GO_LIVE|deploy-web\.sh live|deploy-api\.sh \S+ prod/, `${name} could go live`)
    assert.doesNotMatch(flow, /firebase-tools|gcloud run deploy/, `${name} deploys without the scripts`)
  }
  for (const script of ['infra/deploy-web.sh', 'infra/deploy-api.sh']) assert.match(read(script), /only_live/)
})
