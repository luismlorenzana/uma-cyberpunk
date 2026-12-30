// Every story fight has a board (#323): each chapter of the golden campaign's Cyberpunk sheet (uma-platform's
// `packages/stand-in-story`, "The campaign") that has a fight, its road and its objective, with whichever named foe the story sends,
// is a board the rules have and the screen can stage. The automatic win is left for nobody to send.
import { MISSIONS, SYSTEMS, WAYS } from '@cyber/rules/battle'
import { expect, it } from 'vitest'
import { boardsOf } from './boards'
import { STAGINGS } from './staging'

const PEOPLES = Object.keys(WAYS)
/** Each fight chapter, by the scope it's fought in, and the named foes a story could send it. */
const CHAPTERS: readonly [string, readonly (readonly string[])[]][] = [
  ...['strike', 'freed'].map((c): [string, string[][]] => [`party/1/${c}`, [[]]]),
  ['party/1/lieutenant', PEOPLES.map((p) => [`${p}.lieutenant-1`])],
  ['pair/1/crossing', [[]]],
  ['pair/1/expedition', PEOPLES.flatMap((p) => [1, 2, 3].map((n) => [`${p}.herald-${n}`]))],
  ...SYSTEMS.flatMap((s) => ['capital', 'node'].map((c): [string, string[][]] => [`home/${s}/${c}`, [[], [`${s}.outer.queen`]]])),
  ...['finale-1', 'finale-2'].map((c): [string, string[][]] => [`story/${c}`, [[], ...SYSTEMS.map((s) => [`${s}.outer.queen`, `${s}.inner.queen`])]]),
]

it.each(CHAPTERS)('%s: its road and its objective are boards, staged, whoever the story sends', (chapter, sent) => {
  for (const foes of sent) for (const fight of ['road', 'objective']) {
    const address = `${chapter}/${fight}`, boards = boardsOf(address, foes)
    expect(boards[0], address).not.toBe(address)
    for (const id of boards) { expect(MISSIONS[id], `${address} → ${id}`).toBeDefined(); expect(STAGINGS[id], `${address} → ${id}`).toBeDefined() }
  }
})
