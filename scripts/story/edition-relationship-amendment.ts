import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { CAPTAIN_OPTION_TEXT_LIMIT, P } from '../../packages/domain/src/story/parse'
import { editionDigest } from './edition-source'

const p = new P('UC43 relationship option amendment')
const name = 'uc43-relationship-options.json'
const sha256 = /^[a-f0-9]{64}$/
const captainText = /^scenes\.\d+\.steps(?:\.\d+\.(?:captain|choice)\.\d+\.then)*\.\d+\.captain\.\d+\.text$/

type Activity = { chapter: string; sha256: string }
type Register = { profiles: { activities: Activity[] }[] }
const json = (bytes: Buffer) => JSON.parse(bytes.toString('utf8')) as unknown

function contained(root: string, path: string) {
  const full = realpathSync(path)
  const rel = relative(root, full)
  if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) return p.fail(name, 'source path is outside its declared root')
  return full
}

function pinned(path: string, expected: unknown) {
  const bytes = readFileSync(path)
  if (typeof expected !== 'string' || !sha256.test(expected) || editionDigest(bytes) !== expected) {
    return p.fail(name, 'source digest differs: ' + path)
  }
  return bytes
}

function proveOptions(before: unknown, after: unknown, at: string): number {
  if (isDeepStrictEqual(before, after)) return 0
  if (captainText.test(at) && typeof before === 'string' && typeof after === 'string' &&
      before.length > CAPTAIN_OPTION_TEXT_LIMIT && after.trim() && after.length <= CAPTAIN_OPTION_TEXT_LIMIT) return 1
  if (before && after && typeof before === 'object' && typeof after === 'object' && Array.isArray(before) === Array.isArray(after)) {
    const prior = Object.entries(before)
    if (prior.length === Object.keys(after).length && prior.every(([key]) => Object.hasOwn(after, key))) {
      return prior.reduce((count, [key, value]) =>
        count + proveOptions(value, (after as Record<string, unknown>)[key], at ? at + '.' + key : key), 0)
    }
  }
  return p.fail(at, 'only shortening an overlength Captain response is allowed')
}

export function readEditionRelationshipAmendment(receiptPath: string, receiptSha256: string, relationshipPath: string,
  previousRelationshipSha256: unknown) {
  const handbacks = dirname(realpathSync(receiptPath))
  const amendment = resolve(handbacks, name)
  if (!existsSync(amendment)) return undefined
  const bytes = readFileSync(contained(handbacks, amendment))
  const row = p.object(json(bytes), name, ['schemaVersion', 'kind', 'accepted', 'by',
    'uc43Sha256', 'previousRelationshipSha256', 'relationshipSha256', 'chapters'])
  if (row.schemaVersion !== 1 || row.kind !== 'uc43-relationship-option-amendment' ||
      typeof row.accepted !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.accepted) ||
      typeof row.by !== 'string' || !row.by.trim() || row.uc43Sha256 !== receiptSha256 ||
      row.previousRelationshipSha256 !== previousRelationshipSha256) {
    return p.fail(name, 'expected a reviewed amendment to this exact accepted UC43 receipt and relationship register')
  }

  const kit = dirname(handbacks)
  const baseline = contained(kit, resolve(kit, 'snapshots/uc43-accepted/relationships'))
  const priorRegister = pinned(contained(baseline, resolve(baseline, 'register.json')), previousRelationshipSha256)
  const activeRoot = dirname(realpathSync(relationshipPath))
  const currentRegister = pinned(relationshipPath, row.relationshipSha256)
  const prior = json(priorRegister) as Register
  const priorChapters = new Map(prior.profiles.flatMap(profile => profile.activities.map(entry => [entry.chapter, entry] as const)))
  const seen = new Set<string>()
  const chapters = p.list(row.chapters, 'chapters', (entry, at) => p.object(entry, at, ['chapter', 'previousSha256', 'sha256']), 200)
  if (!chapters.length) return p.fail('chapters', 'expected amended chapters')
  for (const change of chapters) {
    const id = p.slug(change.chapter, 'chapter')
    const activity = priorChapters.get(id)
    if (seen.has(id) || !activity || activity.sha256 !== change.previousSha256 || typeof change.sha256 !== 'string') {
      return p.fail(id, 'chapter does not match its original accepted relationship pin')
    }
    const path = 'chapters/' + id + '.json'
    const before = json(pinned(contained(baseline, resolve(baseline, path)), change.previousSha256))
    const after = json(pinned(contained(activeRoot, resolve(activeRoot, path)), change.sha256))
    if (!proveOptions(before, after, '')) return p.fail(id, 'expected an overlength Captain response to be corrected')
    activity.sha256 = change.sha256
    seen.add(id)
  }
  if (!isDeepStrictEqual(prior, json(currentRegister))) return p.fail(name, 'only reviewed chapter pins may change in the relationship register')
  return { priorRegister, sha256: editionDigest(bytes) }
}
