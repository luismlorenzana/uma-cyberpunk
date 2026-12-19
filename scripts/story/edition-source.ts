import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { isAbsolute, relative, resolve, sep, basename, dirname } from 'node:path'
import { readStoryFiles } from './files'

export const editionDigest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const ordered = (a: string, b: string) => a.localeCompare(b, 'en')
type StoryInput = NonNullable<ReturnType<typeof readStoryFiles>>
const roleNames = ['chapters', 'worlds', 'relationships', 'registers', 'casting'] as const
type Role = typeof roleNames[number]

export function resolveEditionBook(file: string) {
  const bookFile = realpathSync(file)
  const content = dirname(dirname(bookFile))
  const bytes = readFileSync(bookFile)
  const book = JSON.parse(bytes.toString('utf8')) as { schema?: number; game?: string; roles?: Record<string, unknown> }
  if (book.schema !== 1 || book.game !== 'cyberpunk') throw new Error('Expected a Cyberpunk BOOK.json with schema 1')
  const paths = [...(Array.isArray(book.roles?.text) ? book.roles.text : []),
    ...(Array.isArray(book.roles?.registers) ? book.roles.registers : [])].filter((value): value is string => typeof value === 'string')
  const roots: Partial<Record<Role, string>> = {}
  const unavailable: string[] = []
  for (const role of roleNames) {
    const name = role === 'casting' ? 'casting.json' : role
    const matching = paths.filter(path => basename(path) === name)
    const declared = matching[0]
    const path = declared && resolve(content, declared)
    if (matching.length !== 1 || !declared || isAbsolute(declared) || !path || !existsSync(path)) { unavailable.push(role); continue }
    const location = realpathSync(path)
    const rel = relative(content, location)
    if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel) ||
        (role === 'casting' ? !statSync(location).isFile() : !statSync(location).isDirectory())) { unavailable.push(role); continue }
    roots[role] = location
  }
  if (unavailable.length) throw new Error('Missing or invalid BOOK.json roles: ' + unavailable.join(', '))
  const kitPaths = Array.isArray(book.roles?.kit) ? book.roles.kit : []
  const kit = kitPaths.length === 1 && typeof kitPaths[0] === 'string' && !isAbsolute(kitPaths[0]) ? resolve(content, kitPaths[0]) : undefined
  const handback = kit && resolve(kit, 'handback/uc43.json')
  const handbackPath = handback && existsSync(handback) ? realpathSync(handback) : undefined
  if (handbackPath && (relative(content, handbackPath).startsWith('..' + sep) || isAbsolute(relative(content, handbackPath)))) {
    throw new Error('UC43 handback is outside the declared BOOK sources')
  }
  return { content, bookSha256: editionDigest(bytes), roots: roots as Record<Role, string>, handbackPath }
}

export function readEditionInput(source: { dir: string } | { book: string }, overrides: {
  duets?: string; bridgeCues?: string; relationships?: string
} = {}, allowPending = false) {
  if ('dir' in source) {
    const input = readStoryFiles(resolve(source.dir, 'stories'))
    if (!input) throw new Error('Edition Story folder is missing')
    return { input, registers: resolve(source.dir, 'registers'), supplements: overrides, receipt: undefined, handbackPath: undefined }
  }

  const { content, roots, bookSha256, handbackPath } = resolveEditionBook(source.book)
  const input: StoryInput = { files: {}, raw: {}, problems: [] }
  function take(path: string, name: string) {
    const bytes = readFileSync(path)
    input.raw[name] = bytes
    try { input.files[name] = JSON.parse(bytes.toString('utf8')) }
    catch { input.problems.push({ file: name, message: name + ': invalid JSON' }) }
  }
  take(roots.casting, 'casting.json')
  for (const role of ['chapters', 'worlds'] as const) {
    for (const name of readdirSync(roots[role]).filter(name => name.endsWith('.json')).sort(ordered)) {
      take(resolve(roots[role], name), role + '/' + name)
    }
    if (!Object.keys(input.raw).some(name => name.startsWith(role + '/'))) throw new Error('Empty BOOK.json role: ' + role)
  }
  const supplements: typeof overrides = {}
  const declared = { duets: resolve(roots.registers, 'approved-duets.json'),
    bridgeCues: resolve(roots.registers, 'bridge-cues.json'), relationships: resolve(roots.relationships, 'register.json') }
  for (const role of ['duets', 'bridgeCues', 'relationships'] as const) {
    const file = declared[role]
    const explicit = overrides[role]
    if (!existsSync(file) && (explicit || !allowPending)) throw new Error('Missing BOOK.json supplemental input: ' + role)
    if (explicit && realpathSync(explicit) !== realpathSync(file)) throw new Error('Supplement differs from the BOOK.json input: ' + role)
    if (!allowPending || explicit) supplements[role] = file
  }
  const receipt = {
    adapterVersion: 1 as const,
    bookSha256,
    roles: Object.fromEntries(roleNames.map(role => [
      role, relative(content, roots[role]).split(sep).join('/'),
    ])),
  }
  return { input, registers: roots.registers, supplements, receipt, handbackPath }
}
