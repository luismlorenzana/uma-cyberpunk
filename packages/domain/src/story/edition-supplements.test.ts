import { mkdtemp, rm, rmdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { bindEditionBridgeDialogue } from '../../../../scripts/story/edition-bridge-dialogue'
import { readEditionDuets } from '../../../../scripts/story/edition-duets'
import type { EditionCatalog } from './edition'
import type { StoryPack } from './types'

it('requires an accepted two-Uma chapter pin, two distinct crew, both nights and fresh consent', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'edition-visits-'))
  const file = join(folder, 'register.json')
  const id = 'ne-duet-fixture'
  const pin = 'a'.repeat(64)
  const member = ['crew-one', 'crew-two']
  const yes = ['ne-duet-yes-one', 'ne-duet-yes-two']
  const scene = { id: 'visit', cast: member.map(heroine => ({ heroine })), steps: [
    { kind: 'line', speaker: member[0], text: 'Fixture one.' },
    { kind: 'choice', options: [{ then: [{ kind: 'flag', flag: yes[0], set: true }] }] },
    { kind: 'line', speaker: member[1], text: 'Fixture two.' },
    { kind: 'choice', options: [{ then: [{ kind: 'flag', flag: yes[1], set: true }] }] },
  ] }
  const chapter = { id, scenes: [scene], debrief: { steps: [] }, needs: ['night-one', 'night-two'], missions: [] }
  const book = { chapters: { [id]: chapter } } as unknown as StoryPack
  const catalog = { parties: member.map(id => ({ seats: [{ id }] })), chapters: [
    { id: 'night-one', kind: 'night', member: member[0] }, { id: 'night-two', kind: 'night', member: member[1] },
  ] } as unknown as EditionCatalog
  const pins = { [`stories/chapters/${id}.json`]: pin }
  const row = { id: 'fixture', chapter: id, members: member, consentFlags: yes, chapterSha256: pin }
  const data = { schemaVersion: 1, approval: { status: 'accepted' }, pairs: [row] }
  try {
    await writeFile(file, JSON.stringify(data))
    const result = readEditionDuets(file, catalog, book, pins)
    expect(result.rows[0]).toMatchObject({ kind: 'duet', duet: { members: member, yes }, battles: 0 })
    await writeFile(file, JSON.stringify({ ...data, pairs: [{ ...row, members: [member[0], member[0]] }] }))
    expect(() => readEditionDuets(file, catalog, book, pins)).toThrow(/duplicate, unknown or unpinned/)
    await writeFile(file, JSON.stringify(data))
    scene.steps[3] = { kind: 'flag', flag: yes[1], set: true } as never
    expect(() => readEditionDuets(file, catalog, book, pins)).toThrow(/authored choice/)
  } finally { await rm(file, { force: true }); await rmdir(folder) }
})

it('only accepts a bridge cue for its pinned Story marker and actual shared consumers', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'edition-bridge-dialogue-'))
  const file = join(dir, 'bridge.json')
  const pin = 'b'.repeat(64)
  const catalog = { parties: [], sorties: { approach: { placement: 'deployment' } },
    bridgeByChapter: { one: 'approach', two: 'approach' } } as unknown as EditionCatalog
  const story = { chapters: Object.fromEntries(['one', 'two'].map(id => [id, {
    id, scenes: [{ id: id + '-brief', cast: [], steps: [{ kind: 'battle', mission: id + '-board' }] }], debrief: { steps: [] },
  }])) } as unknown as StoryPack
  const pins = { 'stories/chapters/one.json': pin, 'stories/chapters/two.json': pin }
  const row = { sortie: 'approach', placement: 'deployment',
    consumers: ['one', 'two'].map(chapter => ({ chapter, scene: chapter + '-brief', step: 'steps[0]', chapterSha256: pin })),
    cues: [
      { id: 'start-cue', phase: 'start', lines: [{ station: 'pilot', text: 'Fixture line.', fallback: 'Fixture fallback.' }] },
      { id: 'win-cue', phase: 'won', lines: [{ text: 'Fixture win.', fallback: 'Fixture fallback.' }] },
    ] }
  const manifest = { schemaVersion: 1, storyRevision: pin, approval: { status: 'accepted' }, sorties: [row] }
  try {
    await writeFile(file, JSON.stringify(manifest))
    bindEditionBridgeDialogue(file, catalog, story, pins, pin)
    expect(catalog.sorties?.approach?.dialogue?.start?.lines[0]?.station).toBe('pilot')
    row.consumers[1]!.step = 'steps[1]'
    await writeFile(file, JSON.stringify(manifest))
    expect(() => bindEditionBridgeDialogue(file, catalog, story, pins, pin)).toThrow(/insertion marker or Story hash/)
  } finally { await rm(file, { force: true }); await rmdir(dir) }
})
