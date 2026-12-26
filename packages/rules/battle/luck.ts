// The one place a hit could be left to chance (RG3). Today nothing is: what the forecast shows is what happens. To try
// Front Mission's dice, return less than `amount` here, using `roll` and the key; nothing else in the package rolls.

export interface LuckKey { seed: number; turn: number; by: string; target: string; part: string; n: number }

export function lands(amount: number, _key: LuckKey): number {
  return amount
}
