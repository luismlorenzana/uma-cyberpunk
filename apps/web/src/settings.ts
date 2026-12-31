// This game's own words, and the parts it's made of.
import type { ArtLayer } from '@luismlorenzana/uma-engine'
import type { Extension, GameWords } from '@luismlorenzana/uma-engine/react'
import { lifeWith } from '@luismlorenzana/uma-life/react'

export const GAME = 'cyberpunk'

/** In Cyberpunk's voice: short, dry and plain (the canon's `pages/voice.md`). Life brings its own, with the word for her bar. */
export const WORDS: GameWords = {
  title: 'Uma Cyberpunk',
  tagline: 'Somebody’s listening.',
  office: 'Captain',
  begin: 'New game',
  tiers: { met: 'She knows your voice', friend: 'Friends', trusted: 'She trusts you', dating: 'You’re together', 'true-love': 'You promised' },
}

// The battle adds itself with `battle/extension.tsx`. Nothing here changes for it.
const battle = import.meta.glob<{ default: Extension }>('./battle/extension.tsx', { eager: true })

/** Pictures drawn by code for whatever has no approved art yet, loaded once the game is open. */
const standIns: Extension = {
  id: 'stand-ins',
  layers: async (about) => {
    const [{ createStandIns }, { sketchLayer }] = await Promise.all([import('@luismlorenzana/uma-stand-in-art'), import('@luismlorenzana/uma-engine/sample')])
    const known = (id: string) => {
      const main = about.person(id)?.colour
      return main ? { theme: { main } } : {}
    }
    const sketch = sketchLayer(GAME)
    // The title is a place, not a person: the stand-ins would draw somebody nobody knows there.
    const title: ArtLayer = { source: 'stand-in', find: (key, slot) => (slot.kind === 'splash' && slot.subject === 'title' ? sketch.find(key, slot) : undefined) }
    return { art: [title, createStandIns({ game: GAME, known, backdrop: false }), sketch] }
  },
}

/** In order: the first that has a picture or a screen gives it. */
const decks = lifeWith({ place: () => import('./ship/Deck') })
const campaign: Extension = {
  ...decks,
  // Her page: her dates, and how she fights (uma-platform's pillars, U1), the fight's own words for her sheet.
  heroineTabs: [...decks.heroineTabs ?? [], { id: 'dates', title: 'Date', load: () => import('./Dates') }, { id: 'fights', title: 'Battle', load: () => import('./battle/HowSheFights') }],
  module: () => import('./roster').then(m => m.roster),
  menu: [...decks.menu ?? [], { at: 'record', path: 'chapters', title: 'Chapters' }],
  screens: [
    { path: 'quarters', title: 'Shared quarters', menu: false, load: () => import('./Quarters') },
    { path: 'watches', title: 'Watches', menu: false, load: () => import('./ship/Watches') },
    { path: 'crewbook', title: 'Crew Book', menu: false, load: () => import('./ship/CrewBook') },
    ...decks.screens!.map(screen => ({ ...screen, load: async () => {
      const [day, { withChapters }] = await Promise.all([screen.load(), import('./Campaign')])
      return { default: withChapters(day.default) }
    } })),
    { path: 'chapters', title: 'Chapters', menu: false, load: () => import('./Campaign') },
  ],
}
const ship: Extension = { id: 'ship', module: () => import('./ship/ship').then(m => m.ship) }
/** The ship's stores, on Life's shared stores engine (docs/ship.md, "The ship's stores"). */
const economy: Extension = { id: 'economy', module: () => import('./ship/economy').then(m => m.economy) }
const logbook: Extension = { id: 'logbook', module: () => import('./homeLife').then(m => m.logbook) }
export const EXTENSIONS: readonly Extension[] = [campaign, ship, economy, logbook, ...Object.values(battle).map((file) => file.default), standIns]
