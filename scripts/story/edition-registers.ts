import { createHash } from 'node:crypto'
import {
  EDITION_ACT_I, EDITION_BOARDS, EDITION_CANON_BOARDS, EDITION_LABELS, deriveTastes, editionPartyFlag, editionRosterShape, isEditionChapter, ROLES, STAND_IN_BANDS, type EditionRomance, type PostKind,
  type EditionCatalog, type EditionChapterPlan, type EditionEnemy, type EditionKind, type EditionParty, type EditionSeat, type StoryPack,
} from '../../packages/domain/src/index'
import { P } from '../../packages/domain/src/story/parse'

type Row = Record<string, unknown>
type Role = typeof ROLES[number]
type Shape = NonNullable<ReturnType<typeof editionRosterShape>>
const row = (value: unknown, at: string): Row => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${at}: expected an object`)
  return value as Row
}
const storyRow = (value: unknown, at: string) => value == null ? {} : row(value, at)
const p = new P('edition registers')
const slug = (value: unknown, at: string) => p.slug(value, at)
const optional = (value: unknown, at: string) => value == null ? undefined : slug(value, at)
const optionalName = (value: unknown, at: string) => value == null ? undefined : p.text(value, at, 80)
const integer = (value: unknown, at: string, cap = 999_999_999) => p.int(value, at, 1, cap)
const list = (value: unknown, at: string, max: number) => p.list(value, at, row, max)
const keys = (value: unknown, at: string, max = 12) => p.list(value, at, slug, max)
const check = (ok: unknown, at: string, message: string) => { if (!ok) p.fail(at, message) }
const job: Record<Role, PostKind> = { vanguard: 'engineer', striker: 'mechanic', gunner: 'navigator', netrunner: 'signals', medic: 'medic' }

function readParties(value: unknown, book: StoryPack, shape: Shape): EditionParty[] {
  const all = list(value, 'parties', 50)
  const recut = shape.waves === 4
  const firstMembers = list(all[0]?.members, 'parties[0].members', 5)
  const boards = firstMembers.some(member => member.board === EDITION_CANON_BOARDS[0]) ? EDITION_CANON_BOARDS : EDITION_BOARDS
  const leadBoard = boards[0]
  const seats = new Set<string>()
  const outfits = new Map(book.casting.leads.map(lead => [lead.outfit, lead.world]))
  const heroines = new Set(book.casting.heroines.map(heroine => heroine.board))
  const parties = all.map((entry, i): EditionParty => {
    const at = `parties[${i}]`
    const number = integer(entry.number, at, shape.parties)
    const wave = integer(entry.wave, at, shape.waves)
    check(number === i + 1 && wave === Math.ceil(number / 10), at, 'party numbering or wave does not agree with the register')
    const system = slug(entry.system, at)
    const world = slug(entry.homeWorld, at)
    const capital = slug(entry.capital, at)
    const locations = book.worlds[world]?.locations ?? []
    check(locations.some(location => location.id === capital), at, 'capital is not on the home world')
    const story = storyRow(entry.story, at)
    const place = optional(story.place, at)
    check(place === undefined || (place !== capital && locations.some(location => location.id === place)), at, 'home place is not a district on this world')
    const pair = slug(entry.pair, at)
    const sister = integer(entry.sisterParty, at, shape.parties)
    const leader = slug(entry.leader, at)
    const members = list(entry.members, at, 5)
    check(members.length === 5, at, 'expected five seats')
    const outfit = members.find(member => member.board === leadBoard)?.outfit
    const firstRole = book.casting.roles?.[String(outfit)] ?? ROLES[(number - 1) % ROLES.length]!
    const remaining = ROLES.filter(role => role !== firstRole)
    const partySeats = boards.map((board, j): EditionSeat => {
      const member = members.find(candidate => candidate.board === board)
      if (!member) return p.fail(at, `missing ${board} seat`)
      const id = slug(member.id, at)
      const speaker = member.kind === 'outfit' ? integer(member.outfit, at) : id
      check(!seats.has(id) && id === String(speaker), at, 'duplicate or inconsistent seat identity')
      seats.add(id)
      check(typeof speaker === 'number' ? board === leadBoard && outfits.get(speaker) === world
        : (board !== leadBoard || recut) && member.kind === 'heroine' && heroines.has(id), at, 'seat is absent from the edition casting')
      check(member.leader === (id === leader), at, 'seat star does not match the party star')
      const role = board === leadBoard ? firstRole : remaining[j - 1]!
      const name = book.casting.labels?.[id] ?? p.text(member.storyName, at, 80)
      const seat = { id, board, speaker, name, role, job: job[role] }
      if (!recut) return seat
      const romance = member.romance as EditionRomance
      check(['yes', 'ineligible', 'adult-canon'].includes(romance), id, 'missing or invalid romance eligibility')
      const seed = typeof speaker === 'number' ? speaker : createHash('sha256').update(id).digest().readUInt32BE(0)
      const tastes = book.casting.tastes?.[id] ?? deriveTastes(seed, null, role, STAND_IN_BANDS)
      return { ...seat, romance, tastes }
    })
    check(partySeats.some(seat => seat.id === leader), at, 'party has no starred seat')
    return { number, system, world, place, name: optionalName(story.name, at), wave, pair, sister, leader, seats: partySeats }
  })
  check(outfits.size === shape.outfits && heroines.size === shape.parties * 5 - shape.outfits &&
    seats.size === shape.parties * 5 && [...outfits.keys()].every(outfit => seats.has(String(outfit))) &&
    [...heroines].every(heroine => seats.has(heroine)), 'casting', 'cast and roster seats must match the edition layout')
  const systems = new Set(parties.map(party => party.system))
  check(systems.size === shape.systems, 'parties', 'expected five home systems')
  for (const system of systems) {
    const local = parties.filter(party => party.system === system)
    check(local.length === shape.partiesPerSystem && new Set(local.map(party => party.world)).size === 1 &&
      new Set(local.map(party => party.pair)).size === shape.waves, system, 'expected one same-world pair per wave')
    for (let wave = 1; wave <= shape.waves; wave++) check(local.filter(party => party.wave === wave).length === 2, system, 'expected one pair per wave')
  }
  return parties
}

function readEnemies(value: unknown, parties: EditionParty[], book: StoryPack, shape: Shape) {
  const courts = list(value, 'courts', 5)
  check(courts.length === 5, 'courts', 'expected five courts')
  const slugs = new Set<string>()
  const peopleIds = new Set<string>()
  const systems = new Set<string>()
  const result: EditionEnemy[] = []
  const reserves = new Set<string>()
  for (const court of courts) {
    const system = slug(court.system, 'court.system')
    check(!systems.has(system) && parties.some(party => party.system === system), 'courts', 'duplicate or unknown court system')
    systems.add(system)
    const people = list(court.peoples, system, 2)
    check(people.length === 2, system, 'expected two peoples')
    for (const group of people) {
      const id = slug(group.id, system)
      check(!peopleIds.has(id), system, 'duplicate people')
      peopleIds.add(id)
      const add = (rank: EditionEnemy['rank'], entry: Row, assignment: Row = {}) => {
        const story = storyRow(entry.story, id)
        const identity = optional(entry.slug ?? story.slug, id)
        if (assignment.reserve !== undefined) {
          check(shape.waves === 4 && assignment.reserve === 'dlc' && rank !== 'queen', id, 'unexpected reserve assignment')
          if (identity) reserves.add(identity)
          return
        }
        const name = identity ? book.casting.labels?.[identity] : optionalName(entry.name ?? story.name, id)
        if (identity) {
          check(!slugs.has(identity) && book.casting.minor.includes(identity) && !!book.casting.labels?.[identity], id, 'enemy slug is duplicate or missing from casting')
          slugs.add(identity)
        }
        result.push({ system, people: id, rank, slug: identity, name, pair: optional(assignment.pair, id),
          party: assignment.party === undefined ? undefined : integer(assignment.party, id, shape.parties) })
      }
      add('queen', row(group.queen, id))
      for (const [rank, field, count] of [['general', 'generals', 3], ['lieutenant', 'lieutenants', 5]] as const) {
        const army = list(group[field], id, count)
        check(army.length === count, id, `expected ${count} ${field}`)
        for (const entry of army) add(rank, entry, row(entry.assignment, id))
      }
    }
  }
  check(result.length === shape.enemies, 'enemies', 'active enemy slots do not match the edition')
  for (const enemy of result) if (enemy.rank === 'general') {
    check(!enemy.pair || parties.some(party => party.pair === enemy.pair && party.system === enemy.system),
      enemy.slug ?? enemy.people, 'unknown active General pair')
  }
  for (const party of parties) {
    const assigned = result.filter(enemy => enemy.rank === 'lieutenant' && enemy.party === party.number)
    check(assigned.length === 1 && assigned[0]?.system === party.system, String(party.number), 'expected one same-system lieutenant')
  }
  check([...reserves].every(slug => !slugs.has(slug)), 'enemies', 'an active opponent shares a reserve identity')
  return { enemies: result, reserves }
}

function readPlan(value: unknown, parties: EditionParty[], book: StoryPack, shape: Shape): EditionChapterPlan[] {
  const entries = list(value, 'chapters', shape.chapters)
  check(entries.length === shape.chapters, 'chapters', 'expected the full chapter plan')
  const seats = new Map(parties.flatMap(party => party.seats.map(seat => [seat.id, seat] as const)))
  const outfitIds = new Set(book.casting.leads.map(lead => lead.outfit))
  const ids = new Set<string>()
  const chapters = entries.map((entry): EditionChapterPlan => {
    const id = slug(entry.id, 'chapter.id')
    check(isEditionChapter(id) && !ids.has(id), id, 'invalid or duplicate edition chapter ID')
    ids.add(id)
    const world = slug(entry.world, id)
    check(Object.hasOwn(book.worlds, world), id, 'unknown chapter world')
    const kind = slug(entry.kind, id) as EditionKind
    const act = entry.act as EditionChapterPlan['act']
    const stage = entry.stage as EditionChapterPlan['stage']
    check(Object.hasOwn(EDITION_LABELS, kind) && ['prologue', 'I', 'II', 'III', 'IV'].includes(act) && ['ne1', 'ne2', 'ne3', 'ne4'].includes(stage),
      id, 'unknown act, stage or chapter kind')
    const cast = entry.cast === 'any' ? 'any' : keys(entry.cast, id)
    const leads = p.list(entry.leads, id, (lead, at) => integer(lead, at), 2)
    check((cast === 'any' || (cast.length && new Set(cast).size === cast.length && cast.every(seat => seats.has(seat)))) &&
      leads.length && leads.every(outfit => outfitIds.has(outfit)), id, 'unknown or duplicate cast or lead')
    const needs = keys(entry.needs, id)
    const flags = entry.flags === undefined ? [] : keys(entry.flags, id)
    check(new Set(needs).size === needs.length && new Set(flags).size === flags.length, id, 'duplicate prerequisite or progress flag')
    check(kind === 'aboard' ? flags.length === 2 : flags.length === 0, id, 'boarding flags belong only to pair boarding')
    const battles = p.int(entry.battles, id, 0, 1)
    check((act !== 'prologue' || battles === 0) && (!EDITION_ACT_I.some(mission => mission === kind) || battles === 1), id, 'invalid battle count')
    const member = optional(entry.member, id)
    const romance = kind === 'night' && member ? seats.get(member)?.romance : undefined
    return { id, act, stage, kind, world, cast, leads, needs, flags, battles,
      party: entry.party === undefined ? undefined : integer(entry.party, id, shape.parties),
      pair: optional(entry.pair, id), member, ...(romance ? { romance } : {}), number: integer(entry.number, id, 99), danger: integer(entry.danger, id, 99) }
  })
  const byId = new Map(chapters.map(chapter => [chapter.id, chapter]))
  const visiting = new Set<string>(), visited = new Set<string>()
  function visit(id: string) {
    if (visited.has(id)) return
    const chapter = byId.get(id)
    if (!chapter || visiting.has(id)) return p.fail(id, 'missing or cyclic prerequisite')
    visiting.add(id)
    chapter.needs.forEach(visit)
    visiting.delete(id)
    visited.add(id)
  }
  chapters.forEach(chapter => visit(chapter.id))
  return chapters
}

const same = (a: readonly string[] | 'any', b: readonly string[]) => a !== 'any' && a.length === b.length && a.every(value => b.includes(value))
export function compileEditionRegisters(partiesValue: unknown, enemiesValue: unknown, planValue: unknown, book: StoryPack) {
  const partyRegister = row(partiesValue, 'party register')
  const enemyRegister = row(enemiesValue, 'enemy register')
  const planRegister = row(planValue, 'chapter plan')
  for (const register of [partyRegister, enemyRegister, planRegister]) check(register.schemaVersion === 1, 'register', 'expected schema version 1')
  const pins = row(partyRegister.pins, 'party pins')
  const planPins = row(planRegister.pins, 'plan pins')
  const partyRevision = integer(pins.partyRevision, 'party revision')
  const canonRevision = integer(pins.canonRevision, 'canon revision')
  check(partyRevision === planPins.partyRevision && canonRevision === planPins.canonRevision &&
    pins.partyFileSha256 === planPins.partyFileSha256, 'plan pins', 'the registers come from different Ranker revisions')
  const shape = editionRosterShape(Array.isArray(partyRegister.parties) ? partyRegister.parties.length : 0)
  if (!shape) return p.fail('parties', 'expected a supported forty- or fifty-party layout')
  const parties = readParties(partyRegister.parties, book, shape)
  const chapters = readPlan(planRegister.chapters, parties, book, shape)
  const { enemies, reserves } = readEnemies(enemyRegister.courts, parties, book, shape)
  const find = (id: string, matches: (plan: EditionChapterPlan) => boolean) => {
    const options = chapters.filter(matches)
    if (options.length !== 1) return p.fail(id, 'expected one plan record')
    return options[0]!
  }
  for (const party of parties) {
    const byParty = (kind: EditionKind) => find(party.pair, c => c.kind === kind && c.party === party.number)
    const errands = party.seats.map(seat => {
      const home = find(seat.id, c => c.kind === 'home' && c.party === party.number && c.member === seat.id)
      const errand = find(seat.id, c => c.kind === 'errand' && c.party === party.number && c.member === seat.id)
      check(home.act === 'prologue' && errand.act === 'prologue' && home.needs.length === 0 &&
        same(home.cast, [seat.id]) && same(errand.cast, [seat.id]) && same(errand.needs, [home.id]), seat.id, 'invalid solo route')
      return errand.id
    })
    const reunion = byParty('reunion')
    check(reunion.act === 'prologue' && same(reunion.needs, errands), reunion.id, 'reunion must require all five errands')
    let prior = reunion.id
    for (const kind of EDITION_ACT_I) {
      const chapter = byParty(kind)
      check(chapter.act === 'I' && same(chapter.needs, [prior]) && same(chapter.cast, party.seats.map(seat => seat.id)),
        chapter.id, 'mission progression or five-seat party changed')
      prior = chapter.id
    }
  }
  const pairs = parties.filter(party => party.number % 2 === 1).map(party => {
    const sister = parties[party.number]!
    check(sister.number === party.sister && sister.sister === party.number && sister.pair === party.pair && sister.system === party.system,
      party.pair, 'pair must contain the adjacent sister parties from the same system')
    check(!party.place || !sister.place || party.place === sister.place, party.pair, 'sisters must use the same home place')
    const boarding = find(party.pair, c => c.kind === 'aboard' && c.pair === party.pair)
    const members: [number, number] = [party.number, sister.number]
    const seats = [...party.seats, ...sister.seats].map(seat => seat.id)
    const flags: [string, string] = [editionPartyFlag(party.number), editionPartyFlag(sister.number)]
    const final = chapters.filter(c => c.kind === 'lieutenant' && members.some(number => number === c.party)).map(c => c.id)
    check(boarding.act === 'I' && same(boarding.flags, flags) && same(boarding.needs, final) && same(boarding.cast, seats),
      boarding.id, 'boarding must follow both final missions and seat both parties')
    for (const number of members) {
      const ship = find(party.pair, c => c.kind === 'ship' && c.party === number)
      check(ship.act === 'II' && same(ship.needs, [boarding.id]), ship.id, 'ship route must require sister boarding')
    }
    return { id: party.pair, system: party.system, parties: members, seats, aboard: boarding.id, flags }
  })
  check(new Set(pairs.map(pair => pair.id)).size === shape.pairs, 'pairs', 'expected one distinct record per sister pair')
  if (shape.waves === 4) {
    const byNumber = new Map(parties.map(party => [party.number, party]))
    const outfit = (party?: EditionParty) => party?.seats.find(seat => typeof seat.speaker === 'number')?.speaker as number | undefined
    for (const party of parties) {
      const lead = outfit(party) ?? outfit(byNumber.get(party.sister)) ??
        parties.filter(other => other.system === party.system).map(outfit).find(value => value !== undefined)
      check(lead, String(party.number), 'there is no home-system outfit to index the chapter')
      const owned = chapters.filter(chapter => chapter.party === party.number)
      for (const chapter of owned) check(chapter.leads[0] === lead, chapter.id, 'chapter lead must use its own, sister, or first system outfit')
    }
    for (const chapter of chapters.filter(chapter => chapter.kind === 'node' || chapter.kind === 'capital-op')) {
      const leaders = parties.filter(party => party.world === chapter.world).map(party => party.leader)
      check(leaders.length === shape.partiesPerSystem && same(chapter.cast, leaders), chapter.id, 'the capital must use its local Leaders')
    }
  }
  const catalog: EditionCatalog = { schemaVersion: 1, partyRevision, canonRevision, parties, pairs, enemies, chapters, placeholders: [], scenarios: {} }
  return { catalog, reserves }
}
