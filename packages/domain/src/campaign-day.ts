import type { CabinNight } from './campaign-cabins'
import type { SocialMediaPin } from './social-media-pin'

export interface RankedDateCursor {
  instance: string
  route: string
  venue: string
  release: string
  answers: number[]
  evening?: number[]
  art?: SocialMediaPin | null
}
export interface RankedDateReceipt extends RankedDateCursor { outcome: 'stayed' | 'declined' }

export type SoloNight =
  | { kind: 'visit'; companion: number; scene: string; morning: string | null; pathChoice?: 'trust' | 'heart'; picked?: RankedDateCursor }
  | { kind: 'morning'; companion: number; scene: string; picked?: RankedDateCursor }
export type PairNight =
  | { kind: 'pair-visit'; pair: string; scene: string; morning: string | null }
  | { kind: 'pair-morning'; pair: string; scene: string }
export type CutterNight = { kind: 'cutter-visit'; scene: string }
export type CampaignNight = SoloNight | PairNight | CabinNight | CutterNight
export type CampaignVisit = Extract<CampaignNight, { kind: 'visit' | 'pair-visit' }>

export interface CampaignDay<N extends CampaignNight = CampaignNight> {
  day: number
  pending: N | null
  dateReceipts?: RankedDateReceipt[]
}

export const firstCampaignDay = (): CampaignDay<SoloNight> => ({ day: 1, pending: null })

/** A choice is saved before starting the visit. Ending it settles the night once. */
export function startCampaignNight(day: CampaignDay, visit: CampaignVisit | null): CampaignDay {
  if (day.pending) return day
  return visit ? { ...day, pending: visit } : { ...day, day: day.day + 1, pending: null }
}

export function finishCampaignNightScene(day: CampaignDay, finishedDay: number, finished: CampaignNight): CampaignDay {
  const pending = day.pending
  if (pending?.kind === 'cabin' || finished.kind === 'cabin'
    || pending?.kind === 'cutter-visit' || finished.kind === 'cutter-visit') return day
  if (day.day !== finishedDay || !pending || pending.kind !== finished.kind || pending.scene !== finished.scene) return day
  if (('pair' in pending && (!('pair' in finished) || pending.pair !== finished.pair))
    || ('companion' in pending && (!('companion' in finished) || pending.companion !== finished.companion))) return day
  if (pending.kind === 'morning' || pending.kind === 'pair-morning') return { ...day, pending: null }
  return {
    ...day, day: day.day + 1,
    pending: !pending.morning ? null : pending.kind === 'pair-visit' ? { kind: 'pair-morning', pair: pending.pair, scene: pending.morning }
      : { kind: 'morning', companion: pending.companion, scene: pending.morning },
  }
}
