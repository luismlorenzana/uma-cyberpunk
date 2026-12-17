import type { BattleMap, Objective, Role, Tile } from '../../packages/battle/src/types'
import { editionBosses, type Chapter, type EditionCatalog, type EditionChapterPlan, type EditionScenario, type Mission, type StoryPack } from '../../packages/domain/src/index'

type Site = { rows: string[] } & ({ goal: 'hold'; rounds: number } | { goal: 'escort'; seat: number } |
  { goal: 'reach' | 'all' | 'defeat' | 'free' })
export type ActI = 'strike' | 'collared' | 'lieutenant'

// A–E deploy the five seats. B is reserved for squad seat 2, so L marks a named enemy.
// M and G are Mute and Chorus positions. V is a protected civilian. ! marks a destination.
// 1 marks an elevated walkway, c cover, w wet ground, = grating, and # solid terrain.
const sites: readonly Record<ActI, Site>[] = [
  // Tram awnings and dry steps, flooded wash cradle, then two raised platforms around the carriage.
  {
    strike: { goal: 'hold', rounds: 2, rows: ['..M......', '.c..#..M.', '....##...', '...c.....', '.c...c...', '..cc..c..', '.ABCDE...', '.........'] },
    collared: { goal: 'free', rows: ['....#....', '..#...c..', '...#V.M..', '..wwww...', '.cw##wM..', '....c...c', '.ABCDE...', '.........'] },
    lieutenant: { goal: 'defeat', rows: ['...1L1...', '.G11c11..', '.111.111.', '.wwM.wwG.', '..c..wcc.', '..ww.....', '.ABCDE...', '.........'] },
  },
  // Cargo and maintenance approaches split on the landing. The locked deck and its long stair precede the switch window.
  {
    strike: { goal: 'hold', rounds: 2, rows: ['.M.11..M.', '.11111...', '.1#c#1...', '.1...1...', '...cc....', '.c...#...', '.ABCDE...', '.........'] },
    collared: { goal: 'free', rows: ['..11V1...', '..1#11M..', '..1..1...', 'M.c..1...', '..#..1...', '..c......', '.ABCDE...', '.........'] },
    lieutenant: { goal: 'defeat', rows: ['.11L11...', '..1c1.1G.', '..G#1.11.', '....1.1..', '..M...M..', '.c#..c...', '.ABCDE...', '.........'] },
  },
  // The raiding stair, a wet lens shelf, and a two-sided pier defense.
  {
    strike: { goal: 'hold', rounds: 2, rows: ['.wwMww...', '..1111...', '..1c11M..', '..1..w...', '..1.cw...', '..c..w...', '.ABCDE...', '.........'] },
    collared: { goal: 'free', rows: ['..w#ww...', '.w11V11w.', '..11M11..', '..w.cc#..', '..ww..M..', '..c......', '.ABCDE...', '.........'] },
    lieutenant: { goal: 'hold', rounds: 3, rows: ['....L....', '..G111...', '...c1G...', '....1....', '...c1.wM.', '....w....', '.ABCDE...', '.........'] },
  },
  // Approach the winch via twin pontoons, then rescue on the low float and fight up the pump terraces.
  {
    strike: { goal: 'reach', rows: ['..#.!.M..', '..#.cc...', '.w..#ww..', '.c..#cM..', '.w..#....', '.w.c..w..', '.ABCDE...', '.........'] },
    collared: { goal: 'free', rows: ['..V.c...w', '...w..M.w', '..cc..w..', '..M.#.w..', '.w..#.w..', '.w.c..w..', '.ABCDE...', '.........'] },
    lieutenant: { goal: 'defeat', rows: ['..11L11..', '..1.c1G.w', '.w1.c111.', '..wM.w...', '.M.c...w.', '..w.c....', '.ABCDE...', '.........'] },
  },
  // Run benches to the manual grate, cross a raised spill gate, then fight over the cooling valves.
  {
    strike: { goal: 'reach', rows: ['....!#...', '..c..#M..', '...c.....', '.##.==M..', '..c.==...', '..c..c...', '.ABCDE...', '.........'] },
    collared: { goal: 'free', rows: ['..11V11..', '..1#1M1..', '..1.111..', '...=.M...', '...=.#c..', '..c......', '.ABCDE...', '.........'] },
    lieutenant: { goal: 'defeat', rows: ['..11L1...', '.G1c11G..', '..11....M', '..==c.#..', 'M.==.....', '..c..c...', '.ABCDE...', '.........'] },
  },
  // Lead the evacuation out the side passage, cross the service trench, and take the high meter gallery.
  {
    strike: { goal: 'escort', seat: 2, rows: ['!.....#..', '..c.M.#..', '......#..', '.cc..M#..', '....==..M', '..cc.#...', '.ABCDE...', '.........'] },
    collared: { goal: 'free', rows: ['.111V11..', '..1.c1M..', '..1#111..', '......#..', 'M====.#..', '...c.....', '.ABCDE...', '.........'] },
    lieutenant: { goal: 'defeat', rows: ['....1L11.', '..1111M1.', '..1c1.G1.', '..111..1.', 'M.=.#.c..', '..=..c...', '.ABCDE...', '.........'] },
  },
  // Clear the open well, board the tug from its maintenance lip, then fight above and below the docking bridge.
  {
    strike: { goal: 'all', rows: ['.M.##..M.', '...#..c..', '....#....', '..c...M..', '.#c...c..', '..c.#....', '.ABCDE...', '.........'] },
    collared: { goal: 'free', rows: ['..1.V.1..', '..1.cM1..', '..1..11..', '..111...M', '..1#1....', '...c.....', '.ABCDE...', '.........'] },
    lieutenant: { goal: 'defeat', rows: ['..111L1..', '.M1c111..', '..11.G1..', '..1#..1G.', '..11..1..', '..c...c..', '.ABCDE...', '.........'] },
  },
  // Hold the slack line under the barrier, cross twin gantries, then weather pressure on the curved regulator berth.
  {
    strike: { goal: 'hold', rounds: 2, rows: ['....M1...', '..1111M..', '..1.#.1..', '.11.#....', '.1..#c...', '.c.....c.', '.ABCDE...', '.........'] },
    collared: { goal: 'free', rows: ['.111V.1..', '.1.cM.1..', '.1#1..1..', '.1#1M.1..', '...11.1..', '.cc...c..', '.ABCDE...', '.........'] },
    lieutenant: { goal: 'hold', rounds: 3, rows: ['..111L1..', '.11G111..', '.11..1G..', '..1..1...', '..M..1M..', '.c..c....', '.ABCDE...', '.........'] },
  },
  // Hold the wet underwalk and deck, reach the covered water plate, then take the bridge feeders.
  {
    strike: { goal: 'hold', rounds: 2, rows: ['...11M1..', '...1.11..', '..w.#.1..', '..wMc.1..', '..w...c..', '...c.....', '.ABCDE...', '.........'] },
    collared: { goal: 'free', rows: ['..1.V11..', '..1c11M..', '..1..11..', '..w..#...', '..w.M#...', '..wc.....', '.ABCDE...', '.........'] },
    lieutenant: { goal: 'defeat', rows: ['..L111...', '..1c11G..', '..1..1...', '..wM.1...', '..wG.cM..', '..w..c...', '.ABCDE...', '.........'] },
  },
  // Take the short evacuation route, work under the lift, then push up around both supports.
  {
    strike: { goal: 'escort', seat: 0, rows: ['...##..M.', '..111c.1.', '..1..M.1.', '..1#...1.', '..1..c...', '..#....!.', '.ABCDE...', '.........'] },
    collared: { goal: 'free', rows: ['.11111...', '.1.1V1M..', '.1.#11...', '.1.M.1...', '..c..1...', '..c......', '.ABCDE...', '.........'] },
    lieutenant: { goal: 'defeat', rows: ['...11L1..', '..11.11G.', '..1#..1..', '..1.c.1G.', '.M1...1..', '..c.cM...', '.ABCDE...', '.........'] },
  },
]

// Ranked formations reflect lanes and cover in the ten peoples' private fights descriptions.
// Different roles give those positions distinct weapon ranges and movement on the shared board.
const formations: Record<string, { chorus: Role; mute: Role }> = {
  pantherkin: { chorus: 'striker', mute: 'gunner' },
  cobrakin: { chorus: 'gunner', mute: 'vanguard' },
  wolfkin: { chorus: 'striker', mute: 'gunner' },
  sealkin: { chorus: 'vanguard', mute: 'striker' },
  foxkin: { chorus: 'gunner', mute: 'striker' },
  salamanderkin: { chorus: 'vanguard', mute: 'striker' },
  lionkin: { chorus: 'striker', mute: 'gunner' },
  ramkin: { chorus: 'vanguard', mute: 'striker' },
  tigerkin: { chorus: 'striker', mute: 'gunner' },
  chameleonkin: { chorus: 'striker', mute: 'gunner' },
}

export function editionGuardProfile(spec: EditionChapterPlan, catalog: EditionCatalog, mission: Mission) {
  const bosses = editionBosses(mission)
  const people = catalog.enemies.find(enemy => bosses.includes(enemy.slug ?? '') ||
    (!bosses.length && enemy.party === spec.party && enemy.rank === 'lieutenant'))?.people
  const profile = people && formations[people]
  if (!profile) throw new Error(`${spec.id}: missing rank-and-file tactics for court`)
  return profile
}

function civilianFor(chapter: Chapter, mission: Mission, book: StoryPack, preferred?: string) {
  const launch = chapter.scenes.find(scene => scene.steps.some(step => step.kind === 'battle' && step.mission === mission.id))
  const civilians = launch?.cast.flatMap(actor => actor.minor && !editionBosses(mission).includes(actor.minor) ? [actor.minor] : []) ?? []
  const id = preferred ?? (civilians.length === 1 ? civilians[0] : undefined)
  const label = id && civilians.includes(id) ? book.casting.labels?.[id] : undefined
  if (!id || !label) throw new Error(`${chapter.id}: identify a single registered civilian in the rescue briefing cast`)
  return { id, label }
}

export function bindEditionScenario(chapter: Chapter, mission: Mission, book: StoryPack, scenario: EditionScenario, spec: EditionChapterPlan, catalog: EditionCatalog): EditionScenario {
  const objective = scenario.objective
  if (objective.kind === 'escort') {
    const party = catalog.parties[spec.party! - 1]!
    if (catalog.parties.length === 40) {
      const named = party.seats.flatMap((seat, index) => mission.brief?.includes(seat.name) ? [index] : [])
      if (named.length !== 1) throw new Error(`${chapter.id} mission.brief: name exactly one escort from this party`)
      return { ...scenario, objective: { ...objective, unit: `ally-${named[0]}` } }
    }
    const seat = party.seats.find((_, index) => objective.unit === `ally-${index}`)
    if (!seat || !mission.brief?.includes(seat.name)) throw new Error(`${chapter.id}: the escort seat must be the member named in the mission brief`)
  }
  if (spec.kind !== 'collared') return scenario
  if (objective.kind !== 'freeLeader' || objective.collar !== 'latch') throw new Error(`${chapter.id}: the authored Collar rescue requires its latch`)
  return { ...scenario, civilian: civilianFor(chapter, mission, book, scenario.civilian?.id) }
}

export function waveOneScenario(spec: EditionChapterPlan, catalog: EditionCatalog, mission: Mission): EditionScenario | undefined {
  const kind = spec.kind
  if (spec.party === undefined || (kind !== 'strike' && kind !== 'collared' && kind !== 'lieutenant')) return
  const site = sites[spec.party - 1]?.[kind]
  if (!site) return
  const width = site.rows[0]!.length
  const markers = new Map<string, Tile>()
  const wet: Tile[] = [], guards: { kind: 'chorus' | 'mute'; tile: Tile }[] = []
  const heights: string[] = [], tiles: string[] = []
  for (const [y, row] of site.rows.entries()) {
    if (row.length !== width || /[^ABCDELMGV!.#cw=1]/.test(row)) throw new Error(`${spec.id}: invalid board row ${y}`)
    for (const [x, cell] of [...row].entries()) {
      const tile: Tile = [x, y]
      if (cell === 'w') wet.push(tile)
      if (cell === 'M' || cell === 'G') guards.push({ kind: cell === 'M' ? 'mute' : 'chorus', tile })
      if ('ABCDELV!'.includes(cell)) {
        if (markers.has(cell)) throw new Error(`${spec.id}: repeated board marker ${cell}`)
        markers.set(cell, tile)
      }
    }
    heights.push(row.replace(/[^1]/g, '0'))
    tiles.push(row.replace(/[^#c=]/g, '.'))
  }
  const marker = (cell: string) => {
    const tile = markers.get(cell)
    if (!tile) throw new Error(`${spec.id}: missing board marker ${cell}`)
    return tile
  }
  const bosses = editionBosses(mission)
  const profile = editionGuardProfile(spec, catalog, mission)
  const map: BattleMap = {
    schemaVersion: 1, id: spec.id, width, depth: site.rows.length, heights, tiles,
    spawns: { squad: [...'ABCDE'].map(marker), enemy: [
      ...(bosses.length ? [marker('L')] : []), ...(site.goal === 'free' ? [marker('V')] : []), ...guards.map(guard => guard.tile),
    ] },
    ...(wet.length ? { states: { wet } } : {}),
  }
  let objective: Objective
  switch (site.goal) {
    case 'hold': objective = { kind: 'hold', rounds: site.rounds }; break
    case 'escort': objective = { kind: 'escort', unit: `ally-${site.seat}`, tile: marker('!') }; break
    case 'reach': objective = { kind: 'reach', tile: marker('!') }; break
    case 'all': objective = { kind: 'defeatAll' }; break
    case 'defeat': objective = { kind: 'defeatLeader' }; break
    case 'free': objective = { kind: 'freeLeader', collar: 'latch' }; break
  }
  return { objective, map, regulars: guards.length, formation: guards.map(guard => ({ kind: guard.kind, role: profile[guard.kind] })) }
}
