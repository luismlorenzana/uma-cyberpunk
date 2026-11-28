
import { newSave, parseCampaignBook, STAND_IN_FILES, type CampaignQuest } from '@cyber/domain'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { describeCampaignQuest, indexCampaignNavigation, nextStoryChapter } from './navigation'
import OperationsScreen from './OperationsScreen'
import { portRoute } from './map-navigation'

function campaign() {
  return parseCampaignBook({ ...STAND_IN_FILES, 'campaign.json': {
    schemaVersion: 1, draft: true, opening: 'opening',
    quests: [{ id: 'opening', title: 'First Watch', scene: 'sw1-ch1-s1' },
      { id: 'next', title: 'Second Watch', scene: 'sw1-ch1-s3', after: 'opening' }],
    art: [], assets: [],
  } })
}

it('lists the actual missing chapter and checks availability again after it is completed', () => {
  const book = campaign(), save = newSave('review', '2026-11-25T12:00:00Z'), index = indexCampaignNavigation(book)
  const next = index.quests.get('next')!
  expect(describeCampaignQuest(next, book, save, undefined, new Set(), index)).toMatchObject({
    ready: false, reason: 'Finish First Watch',
  })
  const opened = { ...save, story: { ...save.story, seen: ['sw1-ch1-s1'] } }
  expect(describeCampaignQuest(next, book, opened, undefined, new Set(['opening']), index).ready).toBe(true)
  const pending: CampaignQuest = { ...next, port: 'away-port' }
  const away = describeCampaignQuest(pending, book, opened, 'current-port', new Set(['opening']), index)
  expect(away.ready).toBe(false)
})

it('keeps current and completed quests distinct when browsing the Operations menu', () => {
  const book = campaign(), blank = newSave('review', '2026-11-25T12:00:00Z')
  const save = { ...blank, story: { ...blank.story, seen: ['sw1-ch1-s1'] } }
  const common = { book, save, complete: new Set(['opening']), navigation: indexCampaignNavigation(book), open: () => {},
    travel: () => {}, onBrowse: () => {} }
  const ready = renderToStaticMarkup(<OperationsScreen {...common}
    browse={{ type: 'All', act: 'All acts', state: 'Ready', search: '', page: 0 }} />)
  expect(ready).toContain('Second Watch')
  expect(ready).not.toContain('First Watch')
  const cleared = renderToStaticMarkup(<OperationsScreen {...common}
    browse={{ type: 'Story', act: 'All acts', state: 'Completed', search: 'first', page: 0 }} />)
  expect(cleared).toContain('First Watch')
  expect(cleared).not.toContain('Second Watch')
})

it('offers travel only when the operation is ready at its destination and the route is open', () => {
  const plain = campaign(), quest = { ...plain.quests[1]!, port: 'outer-dock' }
  const empty = { fuel: 0, provisions: 0, alloy: 0 }
  const ports = ['home-port', 'outer-dock'].map(id => ({
    id, name: id === 'home-port' ? 'Home Port' : 'Outer Dock', scene: 'sw1-ch1-s1',
    stock: empty, produces: empty, upkeep: empty, reserve: empty,
  }))
  const book = { ...plain, supply: { after: 'opening', start: 'home-port', ports,
    routes: [{ from: 'home-port', to: 'outer-dock', fuel: 1, flag: 'route-open' }] } }
  const blank = newSave('review', '2026-11-25T12:00:00Z')
  const save = { ...blank, story: { ...blank.story, seen: ['sw1-ch1-s1'] } }
  const completed = new Set(['opening']), index = indexCampaignNavigation(book)
  expect(describeCampaignQuest(quest, book, save, 'home-port', completed, index)).toMatchObject({
    state: 'Locked', reason: 'Check passage to Outer Dock in Navigation',
  })
  const open = { ...save, story: { ...save.story, flags: ['route-open'] } }
  expect(describeCampaignQuest(quest, book, open, 'home-port', completed, index)).toMatchObject({
    state: 'Travel', nextPort: { id: 'outer-dock' },
  })
  expect(describeCampaignQuest(quest, book, open, 'outer-dock', completed, index).state).toBe('Ready')
  expect(describeCampaignQuest(quest, book, open, 'home-port', new Set(), index).state).toBe('Locked')
})


it('distinguishes clearance, first-leg affordability and the cost of the whole itinerary', () => {
  const plain = campaign(), empty = { fuel: 0, provisions: 0, alloy: 0 }
  const ports = ['home-port', 'relay', 'outer-dock'].map(id => ({
    id, name: id, scene: 'sw1-ch1-s1', stock: empty, produces: empty, upkeep: empty, reserve: empty,
  }))
  const book = { ...plain, supply: { after: 'opening', start: 'home-port', ports, routes: [
    { from: 'home-port', to: 'relay', fuel: 2 },
    { from: 'relay', to: 'outer-dock', fuel: 3, flag: 'fa-return-to-play' },
  ] } }
  const blank = newSave('review', '2026-11-25T12:00:00Z'), target = ports[2]!
  expect(portRoute(book, blank, target, 'home-port', 6, [])).toMatchObject({
    state: 'locked', reason: 'Complete the homecoming to reopen civilian routes.',
  })
  const cleared = { ...blank, story: { ...blank.story, flags: ['fa-return-to-play'] } }
  const stock = { port: 'home-port', stores: {}, fuel: 1, provisions: 4, shortfall: 0, reliefDay: null }
  expect(portRoute(book, { ...cleared, campaignSupply: stock }, target, 'home-port', 1, [])).toMatchObject({
    state: 'short', text: 'Need 1 fuel to depart',
  })
  expect(portRoute(book, { ...cleared, campaignSupply: { ...stock, fuel: 2 } }, target, 'home-port', 2, [])).toMatchObject({
    state: 'open', stop: { port: 'relay' }, journey: { fuel: 5, watches: 2, affordable: false },
  })
})

it('keeps a completed chapter’s continuation on its own route', () => {
  const plain = campaign(), save = newSave('review', '2026-11-25T12:00:00Z')
  const opening = plain.quests[0]!
  const connected = { ...plain.quests[1]!, id: 'follow-up' }
  const unrelated = { ...plain.quests[1]!, id: 'other-story', after: undefined }
  const side = { ...connected, id: 'side', flags: ['post-visit'] }
  const book = { ...plain, quests: [opening, unrelated, side, connected] }
  const completed = new Set([opening.id]), navigation = indexCampaignNavigation(book)
  const state = { ...save, story: { ...save.story, seen: [opening.scene] } }
  expect(nextStoryChapter(opening, book, state, undefined, completed, navigation)).toBe(connected)
  expect(nextStoryChapter(unrelated, book, state, undefined, completed, navigation)).toBeUndefined()
})

it('hands a first expedition to the shared Gate before its next personal stop', () => {
  const plain = campaign(), save = newSave('review', '2026-11-25T12:00:00Z')
  const [opening, base] = plain.quests
  const launch = { ...base!, id: 'launch' }, stop = { ...base!, id: 'stop' }, home = { ...base!, id: 'return' }
  const gate = { ...base!, id: 'shared-crossing' }
  const duo = { id: 'duo', system: 'home', umas: [1, 2] as const, returns: [], expedition: {
    ship: 'cutter', members: [], route: { name: 'Cutter', launch: launch.id, stops: [stop.id], return: home.id, cargo: { fuel: 1, provisions: 1 } },
  } }
  const book = { ...plain, quests: [opening!, launch, stop, home, gate], fourAct: {
    schemaVersion: 1 as const, systems: new Map(), arcs: new Map(), personalQuestOwners: new Map(),
    duos: new Map([[duo.id, duo]]), transit: { flag: 'crossed', quests: [gate.id] },
  } }
  const index = indexCampaignNavigation(book)
  const state = { ...save, expedition: { duo: duo.id, ship: 'cutter', members: [], fuel: 1, provisions: 1 } }
  expect(nextStoryChapter(launch, book, state, undefined, new Set([launch.id]), index)).toBe(gate)
  const crossed = { ...state, story: { ...state.story, flags: ['crossed'] } }
  expect(nextStoryChapter(gate, book, crossed, undefined, new Set([launch.id, gate.id]), index)).toBe(stop)
})

it('keeps the last capital chapter in Act II when it unlocks an expedition', () => {
  const plain = campaign()
  const clue = { ...plain.quests[0]!, id: 'capital-clue' }
  const launch = { ...plain.quests[1]!, id: 'launch', after: clue.id }
  const duo = { id: 'duo', system: 'home', umas: [1, 2] as const, returns: [], expedition: {
    ship: 'cutter', members: [], route: { name: 'Cutter', launch: launch.id, stops: [], return: 'homecoming', cargo: { fuel: 1, provisions: 1 } },
  } }
  const capital = { entry: 'entry', proof: 'proof', ready: 'ready', escort: 'escort', operation: 'battle',
    settlement: 'settlement', glyph: clue.id, courtFlag: 'court', branches: [] }
  const book = { ...plain, quests: [...plain.quests, clue, launch], fourAct: {
    schemaVersion: 1 as const, systems: new Map(), arcs: new Map(), personalQuestOwners: new Map(),
    duos: new Map([[duo.id, duo]]), capitalRoutes: new Map([[clue.id, capital]]),
  } }
  const { acts } = indexCampaignNavigation(book)
  expect(acts.get(clue.id)).toBe('Act II')
  expect(acts.get(launch.id)).toBe('Act III')
})
