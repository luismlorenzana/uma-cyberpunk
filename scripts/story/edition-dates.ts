import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { EDITION_PERK_TIERS, editionAllowsCourtship, parseChapter, walkSteps, type EditionCatalog, type EditionChapterPlan,
  type EditionDate, type EditionSocial, type StoryPack } from '../../packages/domain/src/index'
import { P } from '../../packages/domain/src/story/parse'
import { editionDigest } from './edition-source'
import { readEditionRelationshipAmendment } from './edition-relationship-amendment'

const p = new P('UC43 social handback')
const json = (bytes: Buffer): unknown => JSON.parse(bytes.toString('utf8'))
function pinned(path: string, expected: unknown) {
  const bytes = readFileSync(path)
  if (editionDigest(bytes) !== expected) throw new Error('UC43 receipt pin differs for ' + path)
  return bytes
}

interface DatePlacement {
  id: string
  seat: string
  n: number
  stage: EditionDate['stage']
  watch: EditionDate['watch']
  worlds: string[]
  places: Record<string, string[]>
  requires: string
  accept: string
  number: number
  danger: number
  leads: number[]
  needs: string[]
}

/** The canonical role supplies these paths. Draft registers alone cannot enable the new rules. */
export function readEditionUc43(receiptPath: string | undefined, relationshipFile: string | undefined, registers: string, duets: string | undefined) {
  if (!relationshipFile) return
  const root = dirname(relationshipFile)
  const datesPath = resolve(root, 'dates.json')
  const perksPath = resolve(root, 'perks.json')
  if (!receiptPath || !existsSync(receiptPath)) {
    if (existsSync(datesPath) || existsSync(perksPath)) throw new Error('UC43 requires its accepted Story handback')
    return
  }
  const receiptBytes = readFileSync(receiptPath)
  const receipt = json(receiptBytes) as {
    accepted?: string; by?: string; packet?: string; sync?: string; syncSha256?: string
    relationships?: { register: string; sha256: string; dates: string; datesSha256: string; perks: string; perksSha256: string }
    visits?: { register: string; sha256: string; total: number }
    nights?: { courtship?: string[] }; prism?: unknown
  }
  const rel = receipt?.relationships
  if (!/^\d{4}-\d{2}-\d{2}$/.test(receipt?.accepted ?? '') || typeof receipt.by !== 'string' || !receipt.by.trim() || receipt.packet !== 'packets/UC43' ||
      receipt.sync !== 'registers/sync.json' || rel?.register !== 'relationships/register.json' ||
      rel.dates !== 'relationships/dates.json' || rel.perks !== 'relationships/perks.json' ||
      receipt.visits?.register !== 'registers/approved-duets.json' || receipt.visits.total !== 480 || !duets) {
    throw new Error('Expected the accepted UC43 Story handback')
  }
  const receiptSha256 = editionDigest(receiptBytes)
  const amendment = readEditionRelationshipAmendment(receiptPath, receiptSha256, relationshipFile, rel.sha256)
  const relationships = json(amendment?.priorRegister ?? pinned(relationshipFile, rel.sha256)) as {
    approval?: { status?: string; by?: string; uc43?: string }
  }
  if (relationships.approval?.status !== 'accepted' || relationships.approval.by !== receipt.by || relationships.approval.uc43 !== receipt.accepted) {
    throw new Error('UC43 reviewer or date differs from the pinned relationship approval')
  }
  pinned(duets, receipt.visits.sha256)
  const sync = json(pinned(resolve(registers, 'sync.json'), receipt.syncSha256)) as {
    schemaVersion?: number; pins?: { storyRevision?: string; register?: string }; dates?: DatePlacement[]; courtshipRoutes?: { seat: string; night: string }[]; prism?: unknown
  }
  if (sync.schemaVersion !== 2 || !/^[a-f0-9]{64}$/.test(sync.pins?.storyRevision ?? '') || !Array.isArray(sync.dates) ||
      !Array.isArray(sync.courtshipRoutes) || !Array.isArray(receipt.nights?.courtship)) {
    throw new Error('Expected a reviewed courtship route register')
  }
  const approvedNights = new Set(receipt.nights.courtship)
  if (approvedNights.size !== receipt.nights.courtship.length || approvedNights.size !== sync.courtshipRoutes.length ||
      sync.courtshipRoutes.some(row => !row || typeof row.seat !== 'string' || typeof row.night !== 'string' || !approvedNights.delete(row.night))) {
    throw new Error('UC43 handback does not match the frozen date and route plan')
  }
  const dates = pinned(datesPath, rel.datesSha256)
  const perks = pinned(perksPath, rel.perksSha256)
  const dailyFile = resolve(dirname(receiptPath), 'daily-dates.json')
  const daily = existsSync(dailyFile) ? readFileSync(dailyFile) : undefined
  const dailyReceipt = daily && p.object(json(daily), 'daily date receipt', ['schemaVersion', 'accepted', 'by', 'uc43Sha256', 'datesSha256', 'dates'])
  if (dailyReceipt && (dailyReceipt.schemaVersion !== 1 || typeof dailyReceipt.accepted !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(dailyReceipt.accepted) || typeof dailyReceipt.by !== 'string' || !dailyReceipt.by.trim() ||
      dailyReceipt.uc43Sha256 !== receiptSha256 || dailyReceipt.datesSha256 !== rel.datesSha256 ||
      !Array.isArray(dailyReceipt.dates) || !dailyReceipt.dates.length)) {
    throw new Error('Expected approved daily dates pinned to the accepted UC43 handback and date register')
  }
  return { root, dates: json(dates), dailyDates: dailyReceipt?.dates, perks: json(perks), placement: sync.dates, expanded: sync.courtshipRoutes, prism: { plan: sync.prism, receipt: receipt.prism }, priorStoryRevision: sync.pins!.storyRevision!,
    priorRelationshipSha256: sync.pins?.register,
    pins: { 'relationships/uc43-handback.json': receiptSha256,
      ...(amendment ? { 'relationships/uc43-relationship-options.json': amendment.sha256 } : {}),
      ...(daily ? { 'relationships/daily-dates.json': editionDigest(daily) } : {}),
      'relationships/dates.json': editionDigest(dates),
      'relationships/perks.json': editionDigest(perks), 'registers/sync.json': receipt.syncSha256! } }
}

export function bindEditionDates(source: NonNullable<ReturnType<typeof readEditionUc43>>, catalog: EditionCatalog, story: StoryPack,
  files: Record<string, unknown>, pins: Record<string, string>) {
  const registry = p.object(source.dates, 'dates', ['schemaVersion', 'note', 'dates'], ['schemaVersion', 'dates'])
  const perksFile = p.object(source.perks, 'perks', ['schemaVersion', 'note', 'slots', 'seats'], ['schemaVersion', 'slots', 'seats'])
  if (registry.schemaVersion !== 1 || perksFile.schemaVersion !== 1 || !same(perksFile.slots, EDITION_PERK_TIERS)) {
    throw new Error('UC43 date and perk registers require schema 1')
  }
  const seats = new Map(catalog.parties.flatMap(party => party.seats.map(seat => [seat.id, seat] as const)))
  const placements = new Map(source.placement.map(row => [row.id, row]))
  const expandedSeats = source.expanded.map(row => {
    const seat = seats.get(row.seat)
    const night = catalog.chapters.find(plan => plan.id === row.night)
    if (!seat || !editionAllowsCourtship(seat.romance) || night?.kind !== 'night' || night.member !== seat.id) return p.fail(row.seat, 'invalid expanded route')
    return seat.id
  })
  if (new Set(expandedSeats).size !== expandedSeats.length) throw new Error('Duplicate expanded route')
  const seen = new Set<string>()
  const titles = new Set<string>()
  const plans = p.list(registry.dates, 'dates', (value, at): EditionChapterPlan => {
    const row = p.object(value, at, ['chapter', 'seat', 'n', 'stage', 'watch', 'world', 'places', 'requires', 'accept', 'title', 'sha256'])
    const id = p.slug(row.chapter, at + '.chapter')
    const seat = seats.get(p.slug(row.seat, at + '.seat'))
    const number = p.int(row.n, at + '.n', 1, 3)
    const place = placements.get(id)
    const world = p.slug(row.world, at + '.world')
    const stage = number === 3 ? 'true-love' : 'romance'
    const watch = number === 1 ? 'free' : number === 2 ? 'shore' : 'either'
    const accept = id + '-ember'
    const milestone = seat && catalog.relationships?.profiles[seat.id]?.find(row => row.kind === stage)
    const title = p.text(row.title, at + '.title', 80)
    if (!seat || !editionAllowsCourtship(seat.romance) || id !== 'ne-date-' + seat.id + '-' + number || seen.has(id) ||
        Object.hasOwn(files, 'chapters/' + id + '.json') || titles.has(title) || !milestone?.accept ||
        !place || place.seat !== seat.id || place.n !== number || place.stage !== stage || place.watch !== watch ||
        !place.worlds.includes(world) || !story.worlds[world] || row.stage !== stage || row.watch !== watch ||
        row.requires !== place.requires || row.requires !== milestone.accept || row.accept !== place.accept || row.accept !== accept) {
      return p.fail(id, 'date must match its approved seat, stage, milestone and placement')
    }
    const raw = pinned(resolve(source.root, 'dates', id + '.json'), row.sha256)
    const path = 'chapters/' + id + '.json'
    const chapter = parseChapter(json(raw), path)
    if (chapter.id !== id || chapter.layer !== 'scripted' || chapter.world !== world || chapter.number !== place.number ||
        chapter.danger !== place.danger || !same(chapter.leads, place.leads) || !same(chapter.needs, place.needs) ||
        !same(chapter.needs, [milestone.chapter]) || chapter.missions.length || chapter.debrief.steps.length ||
        !chapter.scenes.length || chapter.scenes.length > 4 ||
        chapter.scenes.some(scene => scene.cast.length !== 1 || (scene.cast[0]!.outfit ?? scene.cast[0]!.heroine) !== seat.speaker ||
          !place.places[world]?.includes(scene.place) || !story.worlds[world]?.locations.some(location => location.id === scene.place) ||
          'after' in scene.trigger)) return p.fail(id, 'date chapter differs from the approved route')
    if (!same([...new Set(chapter.scenes.map(scene => scene.place))], row.places)) return p.fail(id, 'date scene places differ from the approved register')
    const last = chapter.scenes.at(-1)!
    const turn = last.steps.at(-1)
    const allowed = new Set(['line', 'thought', 'narrate', 'choice', 'captain', 'emote', 'flag'])
    const steps = chapter.scenes.flatMap(scene => [...walkSteps(scene.steps, 'steps')].map(entry => entry.step))
    const branches = turn?.kind === 'choice' || turn?.kind === 'captain' ? turn.options : []
    const flags = steps.filter(step => step.kind === 'flag')
    if (steps.some(step => !allowed.has(step.kind) ||
        ((step.kind === 'line' || step.kind === 'thought') && step.speaker !== seat.speaker) ||
        (step.kind === 'emote' && step.actor !== seat.speaker) ||
        (step.kind === 'captain' && step.options.some(option => option.rapport !== 0))) ||
        flags.length !== 1 || flags[0]!.flag !== accept || !flags[0]!.set || branches.length < 2 ||
        !branches.some(option => option.then.includes(flags[0]!) && option.then.at(-1) !== flags[0])) {
      return p.fail(id, 'expected one affirmative invitation branch, its morning and a decline')
    }
    seen.add(id)
    titles.add(title)
    files[path] = json(raw)
    pins['relationships/dates/' + id + '.json'] = editionDigest(raw)
    return { id, kind: 'date', act: 'II', stage: 'ne4', world, number: chapter.number, danger: chapter.danger,
      leads: chapter.leads, needs: chapter.needs, cast: [seat.id], flags: [], battles: 0, member: seat.id,
      date: { seat: seat.id, title, watch, stage, accept } }
  }, 600)
  if (seen.size !== seats.size * 3 || seen.size !== placements.size) throw new Error('UC43 requires all three dates per heroine')
  const perks: EditionSocial['perks'] = Object.create(null)
  if (!perksFile.seats || typeof perksFile.seats !== 'object' || Array.isArray(perksFile.seats)) throw new Error('Missing UC43 perk lines')
  for (const [seat, value] of Object.entries(perksFile.seats)) {
    if (!seats.has(seat)) return p.fail(seat, 'unknown heroine in perk register')
    const row = p.object(value, seat, EDITION_PERK_TIERS)
    perks[seat] = Object.fromEntries(EDITION_PERK_TIERS.map(tier => [tier, p.text(row[tier], seat + '.' + tier, 160)])) as EditionSocial['perks'][string]
  }
  if (Object.keys(perks).length !== seats.size) throw new Error('UC43 needs a perk line at every tier for every heroine')
  const launchSeats = new Set(catalog.parties.filter(party => party.number === 1 || party.number === 2).flatMap(party => party.seats.map(seat => seat.id)))
  const dailyPlans = source.dailyDates === undefined ? [] : p.list(source.dailyDates, 'dailyDates', (value, at) => {
    const id = p.slug(value, at)
    const plan = plans.find(plan => plan.id === id && plan.date && launchSeats.has(plan.date.seat))
    if (!plan?.date) return p.fail(at, 'expected an approved date for a first-pair heroine')
    return plan
  }, 30)
  const dailyDates = dailyPlans.map(plan => plan.id)
  if (new Set(dailyDates).size !== dailyDates.length) throw new Error('Duplicate approved daily date')
  const aboardChoices = new Set(dailyPlans.flatMap(plan => plan.date?.watch === 'free' && plan.date.stage === 'romance' ? [plan.date.seat] : []))
  if (dailyPlans.some(plan => !aboardChoices.has(plan.date!.seat))) throw new Error('An approved daily date pool needs a Dating-stage route aboard')
  return { plans, social: { schemaVersion: 1, perks, expandedSeats, ...(dailyDates.length ? { dailyDates } : {}) } satisfies EditionSocial }
}

const same = (a: unknown, b: readonly unknown[]) => Array.isArray(a) && a.length === b.length && b.every((value, i) => value === a[i])
