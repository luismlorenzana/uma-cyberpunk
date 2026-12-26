// Production has one way in: live.yml, started by hand with the owner's yes, onto this game's own site. The project hosts other apps too.
// There's no staging and no preview, so a pull request and a merge are only ever checked.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url))), read = (path) => readFileSync(join(root, path), 'utf8')
const flows = Object.fromEntries(readdirSync(join(root, '.github/workflows')).map((name) => [name, read(`.github/workflows/${name}`)]))
/** The names two spaces in, under one of a workflow's own keys. */
const under = (flow, key) => [...(new RegExp(`\\n${key}:\\n((?:[ \\t].*\\n|\\n)+)`).exec(flow)?.[1] ?? '').matchAll(/^ {2}(\w+):/gm)].map((m) => m[1])

test('the site is this game’s own, and what’s on it is the game', () => {
  const game = /^GAME=(\w+)/m.exec(read('apps/api/game.env'))[1], { hosting } = JSON.parse(read('firebase.json'))
  assert.equal(hosting.site, `uma-${game}`)
  assert.equal(hosting.public, 'apps/web/dist')
})
test('going live is started by hand, on main, and asks for the owner’s yes', () => {
  assert.deepEqual(under(flows['live.yml'], 'on'), ['workflow_dispatch'])
  assert.match(flows['live.yml'], /if: github\.ref == 'refs\/heads\/main'/)
  assert.match(flows['live.yml'], /owners_yes:\n(?: {8}.*\n)*? {8}required: true/)
})
test('a pull request and a merge are checked, and can’t deploy', () => {
  assert.deepEqual(Object.keys(flows).sort(), ['check.yml', 'live.yml'])
  const check = flows['check.yml']
  assert.deepEqual([under(check, 'on'), under(check, 'jobs')], [['push', 'pull_request'], ['check']])
  // No way into the cloud, and nothing that would use one.
  assert.doesNotMatch(check, /id-token|google-github-actions|infra\/|firebase|gcloud|: write/)
})

/** One of the scripts that go live, run on a copy with stand-ins for Firebase, Google Cloud and the site. Nothing leaves the machine. */
function run(script, args, env) {
  const at = mkdtempSync(join(tmpdir(), 'uma-live-')), bin = join(at, 'bin')
  try {
    for (const path of ['infra', 'firebase.json', 'apps/api/game.env']) cpSync(join(root, path), join(at, path), { recursive: true })
    mkdirSync(join(at, 'apps/web/dist'), { recursive: true }); writeFileSync(join(at, 'apps/web/dist/index.html'), '<title>Uma Cyberpunk</title>')
    mkdirSync(bin)
    writeFileSync(join(bin, 'pnpm'), '#!/bin/sh\necho "$@" > told.txt\ncp .firebase.live.json sent.json\n', { mode: 0o755 })
    writeFileSync(join(bin, 'gcloud'), '#!/bin/sh\ncase "$*" in *describe*) echo https://api.invalid;; *) echo "$@" > told.txt;; esac\n', { mode: 0o755 })
    // Asked for a code, it gives one: the API's when there's an API, and nobody's when there isn't.
    writeFileSync(join(bin, 'curl'), `#!/bin/sh
case "$*" in
  *--head*) echo "Cache-Control: no-cache";;
  *--write-out*) if [ -n "$HAS_API" ]; then printf 401; else printf 404; fi;;
  */api/health*) echo '{"game":"cyberpunk","build":"abc123"}';;
  *) echo "<title>Uma Cyberpunk</title>";;
esac
`, { mode: 0o755 })
    const { GO_LIVE: _, API_ENABLED: __, ALLOWED_EMAIL: ___, ...rest } = process.env
    const { status, stdout, stderr } = spawnSync('bash', [`infra/${script}`, ...args], { cwd: at, encoding: 'utf8', env: { ...rest, ...env, PATH: `${bin}${delimiter}${process.env.PATH}` } })
    const kept = (name) => { try { return readFileSync(join(at, name), 'utf8') } catch { return undefined } }
    return { status, said: stdout.trim(), stderr, told: kept('told.txt'), sent: kept('sent.json') }
  } finally { rmSync(at, { recursive: true, force: true }) }
}
test('the script puts the game on its own site, and says /api is nobody’s until there’s an API', () => {
  const { status, said, told, sent, stderr } = run('deploy-web.sh', ['live', 'abc123'], { GO_LIVE: 'yes' })
  assert.equal(status, 0, stderr)
  assert.equal(said, 'https://uma-cyberpunk.web.app')
  assert.match(told, /deploy --only hosting:uma-cyberpunk --project=uma-rpg /)
  assert.deepEqual(JSON.parse(sent).hosting.rewrites, [{ source: '!/@(api)/**', destination: '/index.html' }])
})
test('with an API, the site sends /api to the one service there is', () => {
  const site = run('deploy-web.sh', ['live', 'abc123'], { GO_LIVE: 'yes', API_ENABLED: 'true', HAS_API: 'yes' }), api = run('deploy-api.sh', ['an-image', 'prod', 'abc123'], { GO_LIVE: 'yes', ALLOWED_EMAIL: 'somebody@example.com', HAS_API: 'yes' })
  assert.deepEqual([site.status, api.status], [0, 0], site.stderr + api.stderr)
  assert.deepEqual(JSON.parse(site.sent).hosting.rewrites[0], { source: '/api/**', run: { serviceId: 'cyber-api', region: 'us-central1' } })
  assert.match(api.told, /^run deploy cyber-api --image=an-image /)
})
test('neither goes live unasked, or anywhere else', () => {
  const yes = { GO_LIVE: 'yes', ALLOWED_EMAIL: 'somebody@example.com' }, unasked = { ALLOWED_EMAIL: 'somebody@example.com' }
  for (const [script, args, env] of [
    ['deploy-web.sh', ['live', 'abc123'], unasked], ['deploy-web.sh', ['staging', 'abc123'], yes], ['deploy-web.sh', ['preview', '12'], yes],
    ['deploy-api.sh', ['an-image', 'prod', 'abc123'], unasked], ['deploy-api.sh', ['an-image', 'dev', 'abc123'], yes],
  ]) {
    const { status, told } = run(script, args, env)
    assert.deepEqual([status, told], [1, undefined], `${script} ${args.join(' ')}`)
  }
})
