import { expect, it } from 'vitest'
import { parseCampaignDates } from './campaign-dates'
import { parsePack } from './parse'
import { STAND_IN_FILES } from './stand-in'
import type { Scene, Step, StoryPack } from './types'

it('accepts a known shore port only on a milestone and preserves old unrestricted visits', () => {
  const story = parsePack(STAND_IN_FILES).pack as StoryPack
  const scenes = new Map(['first', 'decision', 'regular'].map(id => [id, {
    id, place: 'port', trigger: { arrive: 'port' }, cast: [{ outfit: 9000001 }], steps: id === 'decision'
      ? [{ kind: 'path', trust: [{ kind: 'narrate', text: 'Friends.' }], heart: [{ kind: 'narrate', text: 'Partners.' }] }]
      : [{ kind: 'narrate', text: 'Evening.' }],
  } as Scene]))
  const make = (port?: string) => [{ companion: 9000001, after: 'joined', awards: [], regular: { scene: 'regular', title: 'Chat' },
    milestones: [{ scene: 'first', title: 'Visit', rank: 1, rapport: 1, ...(port ? { port } : {}) }, { scene: 'decision', title: 'Decision', rank: 8, rapport: 0 }] }]
  const parse = (port?: string) => parseCampaignDates(make(port), story, scenes, new Set(['joined']), new Set(), new Set(), new Set(['harbour']))
  expect(parse()[0]?.milestones[0]?.port).toBeUndefined()
  expect(parse('harbour')[0]?.milestones[0]?.port).toBe('harbour')
  expect(() => parse('unknown')).toThrow(/unknown shore port/)
})

it('requires reachable exclusive picked-date outcomes and keeps the approved venue and morning', () => {
  const story = parsePack(STAND_IN_FILES).pack as StoryPack
  const companion = 9000001
  const accept = { kind: 'flag', flag: 'stay', set: true } as const
  const decline = { kind: 'flag', flag: 'decline', set: true } as const
  const branch: Step = { kind: 'choice', options: [
    { text: 'Stay', then: [{ kind: 'captain', options: [
      { text: 'Certainly', tone: 'warm', rapport: 0, then: [accept] },
      { text: 'Goodnight', tone: 'steady', rapport: 0, then: [decline] },
    ] }] },
    { text: 'Goodnight', then: [decline] },
  ] }
  const parse = (steps: Step[], venue = 'harbour', speaker = companion) => {
    const scene = (id: string, steps: Step[], outfit = companion): Scene => ({
      id, place: 'port', trigger: { arrive: 'port' }, cast: [{ outfit }], steps,
    })
    const scenes = new Map([
      scene('first', []), scene('decision', [{ kind: 'path', trust: [decline], heart: [accept] }]), scene('regular', []),
      scene('date', steps, speaker), scene('morning', [{ kind: 'narrate', text: 'Dawn at the dock.' }]),
    ].map(row => [row.id, row]))
    return parseCampaignDates([{
      companion, after: 'joined', awards: [], regular: { scene: 'regular', title: 'Chat' },
      milestones: [{ scene: 'first', title: 'Visit', rank: 1, rapport: 1 }, { scene: 'decision', title: 'Decision', rank: 8, rapport: 0 }],
      routes: [{ id: 'docks', title: 'At the docks', scene: 'date', morning: 'morning', venues: [venue], rank: 10,
        accept: accept.flag, decline: decline.flag, rapport: 5 }],
    }], story, scenes, new Set(['joined']), new Set(), new Set(), new Set(['harbour']))
  }

  expect(parse([branch])[0]?.routes?.[0]).toMatchObject({ id: 'docks', venues: ['harbour'], morning: 'morning' })
  expect(() => parse([accept, decline])).toThrow(/distinct authored stay and decline/)
  expect(() => parse([branch, { ...accept, set: false }])).toThrow(/distinct authored stay and decline/)
  expect(() => parse([{ kind: 'choice', options: [...branch.options, { text: 'Unresolved', then: [] }] }])).toThrow(/one at every ending/)
  expect(() => parse([branch], 'wrong-port')).toThrow(/exact authored ports/)
  expect(() => parse([branch], 'harbour', 9000002)).toThrow(/companion must appear/)
})
