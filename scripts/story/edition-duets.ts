import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { isEditionChapter, walkSteps, type EditionCatalog, type EditionChapterPlan, type StoryPack } from '../../packages/domain/src/index'

interface DuetRow {
  id: string
  chapter: string
  chapterSha256: string
  members: [string, string]
  consentFlags: [string, string]
}

export function readEditionDuets(file: string, catalog: EditionCatalog, book: StoryPack, pins: Record<string, string>) {
  const bytes = readFileSync(file)
  const register = JSON.parse(bytes.toString('utf8')) as {
    schemaVersion?: number
    approval?: { status: string }
    pairs?: DuetRow[]
  }
  if (register?.schemaVersion !== 1 || register.approval?.status !== 'accepted' || !Array.isArray(register.pairs)) {
    throw new Error('A Story-accepted two-Uma visit register is required.')
  }
  const seats = new Set(catalog.parties.flatMap(party => party.seats.map(seat => seat.id)))
  const plans = new Map(catalog.chapters.map(plan => [plan.id, plan]))
  const ids = new Set<string>()
  const visits = new Set<string>()
  const flags = new Set<string>()
  const rows: EditionChapterPlan[] = []
  for (const row of register.pairs) {
    const validPair = typeof row.id === 'string' && /^[a-z0-9][a-z0-9-]{0,54}$/.test(row.id) &&
      Array.isArray(row.members) && row.members.length === 2 && row.members[0] !== row.members[1] &&
      row.members.every(id => seats.has(id))
    if (!validPair || ids.has(row.id) || !isEditionChapter(row.chapter) || plans.has(row.chapter) || visits.has(row.chapter) ||
      !/^[a-f0-9]{64}$/.test(row.chapterSha256) || row.chapterSha256 !== pins[`stories/chapters/${row.chapter}.json`]) throw new Error('Two-Uma register has a duplicate, unknown or unpinned visit.')
    const chapter = book.chapters[row.chapter]
    const nights = row.members.map(id => catalog.chapters.find(plan => plan.kind === 'night' && plan.member === id)?.id)
    if (!chapter || chapter.missions.length || nights.some(id => !id) || chapter.needs.length !== 2 || !nights.every(id => chapter.needs.includes(id!))) {
      throw new Error(`${row.chapter}: the visit must require both individual nights and have no battle.`)
    }
    const allowed = new Set([...row.members, 'captain'])
    const spoken = new Set<string>()
    const freshChoices = new Map<string, string>()
    if (!Array.isArray(row.consentFlags) || row.consentFlags.length !== 2 || row.consentFlags[0] === row.consentFlags[1] ||
      row.consentFlags.some(flag => !/^ne-duet-[a-z0-9-]+$/.test(flag) || flags.has(flag))) {
      throw new Error(`${row.chapter}: register two distinct consent receipts for this visit.`)
    }
    for (const [index, scene] of [...chapter.scenes, { cast: [], steps: chapter.debrief.steps }].entries()) {
      if (scene.cast.some(actor => !allowed.has(String(actor.outfit ?? actor.heroine ?? actor.minor)))) {
        throw new Error(`${row.chapter}: a two-Uma visit has someone outside its approved cast.`)
      }
      for (const { step, path } of walkSteps(scene.steps, `scene[${index}].steps`)) {
        if (step.kind === 'line' || step.kind === 'thought') {
          if (!allowed.has(String(step.speaker))) throw new Error(`${row.chapter}: all speakers must be in the approved visit.`)
          if (step.kind === 'line') spoken.add(String(step.speaker))
        }
        if (step.kind === 'flag' && step.set && row.consentFlags.includes(step.flag)) {
          const at = Math.max(path.lastIndexOf('.choice['), path.lastIndexOf('.captain['))
          if (at < 0 || freshChoices.has(step.flag)) throw new Error(`${row.chapter}: each consent receipt needs a single authored choice.`)
          freshChoices.set(step.flag, path.slice(0, at))
        }
      }
    }
    if (freshChoices.size !== 2 || new Set(freshChoices.values()).size !== 2 || row.members.some(id => !spoken.has(id))) {
      throw new Error(`${row.chapter}: both participants need their own dialogue and separate fresh choices.`)
    }
    ids.add(row.id)
    visits.add(row.chapter)
    row.consentFlags.forEach(flag => flags.add(flag))
    rows.push({
      id: chapter.id, act: 'II', stage: 'ne4', kind: 'duet', world: chapter.world, number: chapter.number,
      danger: chapter.danger, leads: chapter.leads, cast: [...row.members], needs: chapter.needs, flags: [], battles: 0,
      duet: { id: row.id, members: row.members, yes: row.consentFlags },
    })
  }
  return { rows, sha256: createHash('sha256').update(bytes).digest('hex') }
}
