import { walkSteps } from './check'
import type { CampaignBook } from './campaign'
import type { P } from './parse'

export interface CampaignContinuity {
  marker: string
  scenes: ReadonlyMap<string, string>
  missions: ReadonlyMap<string, string>
  flags: ReadonlyMap<string, string>
  members: ReadonlySet<number>
}

export function parseCampaignContinuity(p: P, raw: unknown, book: Pick<CampaignBook, 'scenes' | 'allies' | 'recruits' | 'story' | 'ground' | 'commands' | 'supply'>): CampaignContinuity {
  const path = 'continuity'
  const record = p.object(raw, path, ['marker', 'scenes', 'missions', 'flags'])
  const marker = p.slug(record.marker, path + '.marker')
  if (!marker.startsWith('campaign-timeline-')) p.fail(path + '.marker', 'expected a campaign timeline marker')
  const declaredFlags = new Set<string>()
  for (const scene of book.scenes.values()) {
    for (const { step } of walkSteps(scene.steps, '')) if (step.kind === 'flag') declaredFlags.add(step.flag)
  }
  for (const ground of book.ground.values()) {
    if (ground.win.flag) declaredFlags.add(ground.win.flag)
    for (const contact of ground.talk ?? []) declaredFlags.add(contact.outcome)
    if (ground.rescue?.jackOutFlag) declaredFlags.add(ground.rescue.jackOutFlag)
  }
  for (const command of book.commands.values()) if (command.assault?.disabledFlag) declaredFlags.add(command.assault.disabledFlag)
  for (const route of book.supply?.routes ?? []) if (route.flag) declaredFlags.add(route.flag)
  const missions = new Set(Object.values(book.story.chapters).flatMap(chapter => chapter.missions.map(({ id }) => id)))
  const read = (key: 'scenes' | 'missions' | 'flags', active: ReadonlyMap<string, unknown> | ReadonlySet<string>, limit: number) => {
    const entries = p.list(record[key], path + '.' + key, (raw, field) => {
      const row = p.object(raw, field, ['from', 'to'])
      const from = p.slug(row.from, field + '.from'), to = p.slug(row.to, field + '.to')
      if (!active.has(to)) p.fail(field + '.to', 'expected an active campaign record')
      return [from, to] as const
    }, limit)
    const map = new Map(entries)
    if (entries.length !== map.size || new Set(map.values()).size !== map.size) p.fail(path + '.' + key, 'expected distinct records on both timelines')
    return map
  }
  return { marker, scenes: read('scenes', book.scenes, 24576), missions: read('missions', missions, 1024),
    flags: read('flags', declaredFlags, 8192),
    members: new Set([...(book.recruits?.map(row => row.outfit) ?? []), ...(book.allies?.map(row => row.member) ?? [])]) }
}
