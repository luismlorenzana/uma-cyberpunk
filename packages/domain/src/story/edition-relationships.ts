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
}
