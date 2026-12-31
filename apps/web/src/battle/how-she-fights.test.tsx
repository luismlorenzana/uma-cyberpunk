// How she fights, on her page (docs/rpg/definition.md §9, uma-cyberpunk#428): her sheet in the fight's own words. Everybody here is invented.
import type { Sheet } from '@cyber/rules/battle'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { SheetOf, STAT_SAYS } from './HowSheFights'
import { HABIT, PART, SHAPE, SIGN, TWIST } from './words'

const sheet: Sheet = { id: 'a', role: 'deck', stats: { speed: 5, stamina: 1, power: 3, guts: 3, wit: 3 }, habit: 'patient', signature: { shape: 'cone', twist: 'soak' }, party: '1' }

it('says her role and its rank, her five stats and what each does, her habit and her signature', () => {
  const html = renderToStaticMarkup(<SheetOf sheet={sheet} rank={2} />)
  for (const said of [PART.deck!.name, 'Rank 2', HABIT.patient, SIGN.cone, SHAPE.cone, TWIST.soak, `${STAT_SAYS.speed.name} 5`, `${STAT_SAYS.stamina.name} 1`, STAT_SAYS.wit.does]) expect(html).toContain(said)
  expect(html.match(/data-stat=/g)).toHaveLength(5)
})
it('leaves the rank out before she has one', () => { expect(renderToStaticMarkup(<SheetOf sheet={sheet} />)).not.toContain('Rank') })
