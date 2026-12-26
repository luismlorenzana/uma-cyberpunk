// Who the seats are, for the page: a name, two letters and what she wears. Invented, or a job: no roster names in git.
import type { Cloth } from './board/pixels'

export interface Seat { name: string; short: string; cloth: Cloth; /** What she's like in a fight, for the bench. */ way?: string; /** Her own name for her signature. */ sign?: string }
const foe = (suit: string, trim: string): Cloth => ({ suit, trim, skin: '#c9b4ad', hair: '#6b3a34', kin: false, glow: '#ff5a4d' })
export const SEATS: Readonly<Record<string, Seat>> = {
  her: { name: 'Night Ferry', short: 'NF', sign: 'Last call', cloth: { suit: '#2f7fa6', trim: '#ffd27a', skin: '#f1cfae', hair: '#3a2a52', kin: true, glow: '#8df3ff' }, way: 'Stays back, and covers whoever’s beside her.' },
  hand: { name: 'Crane hand', short: 'CH', cloth: { suit: '#c98a2e', trim: '#fff0c2', skin: '#dca27c', hair: '#8c3b2e', kin: true, glow: '#ffe08a' } },
  soldier: { name: 'Soldier', short: 'S', cloth: foe('#a83f45', '#ffb3a6') },
  machine: { name: 'Machine', short: 'M', cloth: { suit: '#7a3428', trim: '#ffb84d', skin: '#53687c', hair: '#53687c', kin: false, glow: '#ff5a4d' } },
  blade: { name: 'Tin Comet', short: 'TC', sign: 'Falling star', cloth: { suit: '#c04a78', trim: '#ffe3f0', skin: '#f3d2bb', hair: '#d9dde6', kin: true, glow: '#ffb3dd' }, way: 'Goes in first, and lasts longer there.' },
  gun: { name: 'Brass Kettle', short: 'BK', sign: 'Behind me', cloth: { suit: '#3f8a5c', trim: '#ffe08a', skin: '#b98360', hair: '#5a2f1d', kin: true, glow: '#b6ff9e' }, way: 'Fights in the middle, next to everyone.' },
  dockhand: { name: 'Dockhand', short: 'D', cloth: { suit: '#8a8f3c', trim: '#f4ffa8', skin: '#e2b48c', hair: '#4a3426', kin: true, glow: '#dfff7a' } },
  near: { name: 'Escort', short: 'E', cloth: foe('#a83f45', '#ffb3a6') },
  far: { name: 'Soldier', short: 'S', cloth: foe('#a83f45', '#ffb3a6') },
  knife: { name: 'Blade guard', short: 'B', cloth: foe('#8c3a6b', '#ffb0e0') },
  watch: { name: 'Lookout', short: 'L', cloth: foe('#a8622f', '#ffd9a0') },
  net: { name: 'Paper Static', short: 'PS', sign: 'Got your number', cloth: { suit: '#6d5bb8', trim: '#e6dcff', skin: '#ecd3c2', hair: '#2f9e96', kin: true, glow: '#c9b0ff' } },
  med: { name: 'Sunday Rain', short: 'SR', sign: 'Breathing room', cloth: { suit: '#d9dde2', trim: '#7fd8ea', skin: '#c99672', hair: '#e0a03c', kin: true, glow: '#8df3ff' } },
  gate: { name: 'The gate', short: 'G', cloth: { suit: '#8fb2c8', trim: '#ffd27a', skin: '#8fb2c8', hair: '#8fb2c8', kin: false, glow: '#ffd27a' } },
  lieutenant: { name: 'Lieutenant', short: 'L', cloth: foe('#5d2140', '#ffd666') },
  'front-1': { name: 'Soldier', short: 'S', cloth: foe('#a83f45', '#ffb3a6') },
  'front-2': { name: 'Soldier', short: 'S', cloth: foe('#a83f45', '#ffb3a6') },
  'front-3': { name: 'Blade guard', short: 'B', cloth: foe('#8c3a6b', '#ffb0e0') },
  high: { name: 'Lookout', short: 'L', cloth: foe('#a8622f', '#ffd9a0') },
  'boat-1': { name: 'Boarder', short: 'B', cloth: foe('#2f5f8c', '#b0e0ff') },
  'boat-2': { name: 'Boarder', short: 'B', cloth: foe('#2f5f8c', '#b0e0ff') },
  'boat-3': { name: 'Boarder', short: 'B', cloth: foe('#2f5f8c', '#b0e0ff') },
  'late-1': { name: 'Soldier', short: 'S', cloth: foe('#a83f45', '#ffb3a6') },
  'late-2': { name: 'Blade guard', short: 'B', cloth: foe('#8c3a6b', '#ffb0e0') },
  'turret-1': { name: 'Turret', short: 'T', cloth: { suit: '#8d3b30', trim: '#ffb84d', skin: '#4b5c71', hair: '#4b5c71', kin: false, glow: '#ff5a4d' } },
  'turret-2': { name: 'Turret', short: 'T', cloth: { suit: '#8d3b30', trim: '#ffb84d', skin: '#4b5c71', hair: '#4b5c71', kin: false, glow: '#ff5a4d' } },
  relief: { name: 'Next shift', short: 'N', cloth: foe('#7d4bb0', '#e2c8ff') },
  'relief-2': { name: 'Next shift', short: 'N', cloth: foe('#7d4bb0', '#e2c8ff') },
}
export const seatOf = (id: string): Seat => SEATS[id]!
