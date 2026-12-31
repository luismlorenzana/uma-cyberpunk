// Who's who in a fight: a name, and what she wears. A Heroine's come from the pack and her own colours, whoever she is. Whoever lives
// there, and the foes, are known by what they do. The five names here are invented, for a game with no pack.
import type { Mission, UnitSetup } from '@cyber/rules/battle'
import { createContext, useContext } from 'react'
import type { Cloth } from './board/pixels'

export interface Seat { name: string; cloth: Cloth; /** A named foe's own picture, by her slot, where master data has one: drawn in place of her rank's figure. */ picture?: string; /** What she's like in a fight, for the bench. */ way?: string; /** Her own name for her signature. */ sign?: string; /** Whose picture it is, when she's somebody's Heroine. */ heroine?: string }
/** Whoever's in a seat, or a foe, by her id on the board. */
export type Cast = (id: string) => Seat

const foe = (suit: string, trim: string): Cloth => ({ suit, trim, skin: '#c9b4ad', hair: '#6b3a34', kin: false, glow: '#ff5a4d' })
const thing = (suit: string, body: string, glow = '#ff5a4d'): Cloth => ({ suit, trim: '#ffb84d', skin: body, hair: body, kin: false, glow })
const WAYS: Readonly<Record<string, string>> = { her: 'Stays back, and covers whoever’s beside her.', blade: 'Goes in first, and lasts longer there.', gun: 'Fights in the middle, next to everyone.' }
/** The five who hold the seats until somebody's going. */
export const INVENTED: Readonly<Record<string, Seat>> = {
  her: { name: 'Night Ferry', sign: 'Last call', cloth: { suit: '#2f7fa6', trim: '#ffd27a', skin: '#f1cfae', hair: '#3a2a52', kin: true, glow: '#8df3ff' } },
  blade: { name: 'Tin Comet', sign: 'Falling star', cloth: { suit: '#c04a78', trim: '#ffe3f0', skin: '#f3d2bb', hair: '#d9dde6', kin: true, glow: '#ffb3dd' } },
  gun: { name: 'Brass Kettle', sign: 'Behind me', cloth: { suit: '#3f8a5c', trim: '#ffe08a', skin: '#b98360', hair: '#5a2f1d', kin: true, glow: '#b6ff9e' } },
  net: { name: 'Paper Static', sign: 'Got your number', cloth: { suit: '#6d5bb8', trim: '#e6dcff', skin: '#ecd3c2', hair: '#2f9e96', kin: true, glow: '#c9b0ff' } },
  med: { name: 'Sunday Rain', sign: 'Breathing room', cloth: { suit: '#d9dde2', trim: '#7fd8ea', skin: '#c99672', hair: '#e0a03c', kin: true, glow: '#8df3ff' } },
}
/** Somebody from the port, on your side for one fight. */
export const LOCAL: Seat = { name: 'Crane hand', cloth: { suit: '#c98a2e', trim: '#fff0c2', skin: '#dca27c', hair: '#8c3b2e', kin: true, glow: '#ffe08a' } }

/** A foe by her rank, or by what she's carrying. */
function foeSeat(u: UnitSetup): Seat {
  if (u.tier === 'queen') return { name: 'Queen', cloth: foe('#2a1038', '#ffd666') }
  if (u.tier === 'herald') return { name: 'Herald', cloth: foe('#3a1a4d', '#ffd9ff') }
  if (u.tier === 'lieutenant') return { name: 'Lieutenant', cloth: foe('#5d2140', '#ffd666') }
  if (u.tier === 'voice') return { name: 'Lead voice', cloth: foe('#a83f45', '#ffe9c4') }
  if (u.fixed) return u.side === 'crew' ? { name: 'The gate', cloth: thing('#8fb2c8', '#8fb2c8', '#ffd27a') } : { name: 'Machine', cloth: thing('#7a3428', '#53687c') }
  if (u.machine) return u.move ? { name: 'Machine', cloth: thing('#7a3428', '#53687c') } : { name: 'Turret', cloth: thing('#8d3b30', '#4b5c71') }
  const armed = [u.arms.left, u.arms.right]
  if (armed.includes('rifle')) return { name: 'Lookout', cloth: foe('#a8622f', '#ffd9a0') }
  if (armed.includes('blade')) return { name: 'Blade guard', cloth: foe('#8c3a6b', '#ffb0e0') }
  return { name: 'Soldier', cloth: foe('#a83f45', '#ffb3a6') }
}
/** Everybody in a mission. `known` is whatever's truer than that: who's in your seats, and the names a place has for its own. */
export function castOf(m: Mission, known: Readonly<Record<string, Partial<Seat> | undefined>> = {}): Cast {
  const seats = new Map<string, Seat>()
  return (id) => {
    let seat = seats.get(id)
    if (!seat) {
      const setup = m.units.find((u) => u.id === id), way = WAYS[id]
      const base = setup?.side === 'foe' || setup?.fixed ? foeSeat(setup) : setup?.local ? LOCAL : INVENTED[id] ?? LOCAL
      seat = { ...base, ...(way && { way }), ...known[id] }
      seats.set(id, seat)
    }
    return seat
  }
}

const nobody: Cast = () => { throw new Error('A fight’s pieces need its cast around them') }
export const CastContext = createContext<Cast>(nobody)
export const useCast = (): Cast => useContext(CastContext)
