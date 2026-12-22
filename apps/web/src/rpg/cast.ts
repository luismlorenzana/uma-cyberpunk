// Who the seats are, for the page: a name, two letters and what she wears. Invented, or a job: no roster names in git.
import type { Cloth } from './board/pixels'

export interface Seat { name: string; short: string; cloth: Cloth }
export const HER: Seat = { name: 'Night Ferry', short: 'NF', cloth: { suit: '#2f7fa6', trim: '#ffd27a', skin: '#f1cfae', hair: '#3a2a52', kin: true, glow: '#8df3ff' } }
export const SEATS: Readonly<Record<string, Seat>> = {
  hand: { name: 'Crane hand', short: 'CH', cloth: { suit: '#c98a2e', trim: '#fff0c2', skin: '#dca27c', hair: '#8c3b2e', kin: true, glow: '#ffe08a' } },
  soldier: { name: 'Soldier', short: 'S', cloth: { suit: '#a83f45', trim: '#ffb3a6', skin: '#c9b4ad', hair: '#6b3a34', kin: false, glow: '#ff5a4d' } },
  machine: { name: 'Machine', short: 'M', cloth: { suit: '#7a3428', trim: '#ffb84d', skin: '#53687c', hair: '#53687c', kin: false, glow: '#ff5a4d' } },
}
export const seatOf = (id: string): Seat => (id === 'her' ? HER : SEATS[id]!)
