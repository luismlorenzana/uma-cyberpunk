// The playthrough records every screen Uma Design shows (uma-cyberpunk#428; uma-platform's pillars, U1): each of the atlas's 26 routes is
// pictured under its own id, by uma-kit's playthrough or by this game's own steps. A step pictured under an id the atlas doesn't know is
// one Uma Design can't place, so each is an atlas id, or a variant of one (`place-launch-bay`, a `fight-…` picture).
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

/** The atlas's routes, the same for the three games (uma-platform's docs/atlas/routes.json). */
const ATLAS = ['title', 'new-game', 'menu', 'settings', 'journal', 'scene', 'road', 'chapters', 'ending', 'light', 'her', 'album', 'sheet', 'day',
  'calendar', 'evening', 'date', 'festival', 'messages', 'hub', 'place', 'travel', 'fight', 'party', 'run', 'siege']
/** What uma-kit 2.1.0's playthrough pictures itself, whatever the game: its title, new game, opening, first fight and Life's screens. */
const KIT = ['title', 'new-game', 'scene', 'fight', 'her', 'day', 'menu', 'calendar', 'evening', 'album', 'journal', 'light', 'settings', 'messages', 'road', 'festival']

const read = (path) => readFileSync(new URL(`../apps/web/scripts/${path}`, import.meta.url), 'utf8')
const ids = (source, call) => [...source.matchAll(new RegExp(`${call}\\('([a-z0-9-]+)'`, 'g'))].map((m) => m[1])

test('the record writes every atlas id', () => {
  const play = read('check-play.mjs'), week = read('week.mjs')
  const ours = new Set([...ids(play, 'page\\.at'), ...ids(week, 'at')])
  const pictured = new Set([...KIT, ...ours])
  assert.deepEqual(ATLAS.filter((id) => !pictured.has(id)), [])
  // Every one of this game's own pictures is an atlas id, or one of its variants.
  assert.deepEqual([...ours].filter((id) => !ATLAS.includes(id) && !ATLAS.some((route) => id.startsWith(`${route}-`))), [])
  assert.equal(ATLAS.length, 26)
})

test('the week pass pictures without wiping the folder it’s given, and plays without packs', () => {
  const week = read('week.mjs')
  assert.match(week, /runWeek\(web, packs, record\)/)
  assert.doesNotMatch(week, /rmSync|emptyDir|Week needs --packs/)
  assert.match(read('check-play.mjs'), /runWeek\(web, packs, record\)/)
})
