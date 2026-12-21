import type { ShieldSection } from '../ship/command'

export const EDITION_RELATIONSHIP_KINDS = ['talk', 'trusted', 'romance', 'true-love'] as const
export type EditionRelationshipKind = typeof EDITION_RELATIONSHIP_KINDS[number]
export type EditionStanding = 'crew' | Exclude<EditionRelationshipKind, 'talk'>

export interface EditionRelationshipActivity {
  chapter: string
  title: string
  kind: EditionRelationshipKind
  threshold: number
  accept?: string
  watch?: 'free' | 'night'
  ports?: string[]
  standing?: EditionStanding
}

export interface EditionRelationships {
  profiles: Record<string, EditionRelationshipActivity[]>
  rest: Record<string, { seat: string; flag: string; morning: { scene: string; step: string } }>
}

export interface EditionBridgeReadiness {
  bond?: { name: string; section: ShieldSection }
  rest?: { name: string; section: ShieldSection; seat: string }
  morale?: EditionMoraleUse & { name: string; section: ShieldSection; seat: string; shields: number }
}

export const EDITION_PERK_TIERS = ['early', 'middle', 'romance', 'top'] as const
export type EditionPerkTier = typeof EDITION_PERK_TIERS[number]

export interface EditionDate {
  seat: string
  title: string
  watch: 'free' | 'shore' | 'either'
  stage: 'romance' | 'true-love'
  accept: string
}

export interface EditionSocial {
  schemaVersion: 1
  perks: Record<string, Record<EditionPerkTier, string>>
  /** The receipt allows routes to open for these existing seats with their original IDs. */
  expandedSeats: string[]
  /** Exact dates approved for the daily pool in the signed book. */
  dailyDates?: string[]
}

export interface EditionMoraleUse {
  before: number
  spent: number
  tier: EditionPerkTier
}
