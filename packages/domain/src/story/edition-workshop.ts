import { PARTS_BY_ID, RIG_SLOTS, STARTER_PARTS, type Rig } from '../crew/parts'

export const EDITION_RECIPES = {
  'back-close-blade': { materials: 8, watches: 1 },
  'back-deck-cannon': { materials: 10, watches: 1 },
  'back-campaign-mortar': { materials: 14, watches: 2 },
  'back-sniper': { materials: 12, watches: 2 },
  'hand-arc-axe': { materials: 12, watches: 2 },
  'hand-lance': { materials: 9, watches: 1 },
  'hand-marksman': { materials: 10, watches: 1 },
} as const

export type EditionRecipe = keyof typeof EDITION_RECIPES
export type EditionMaterialsAct = 'I' | 'II' | 'III' | 'IV'
const clearMaterials: Record<EditionMaterialsAct, number> = { I: 1, II: 2, III: 2, IV: 3 }
const capacity = 255
const issued = new Set(STARTER_PARTS.map(part => part.id))

export interface EditionWorkshop {
  materials: number
  owned: EditionRecipe[]
  work?: { part: EditionRecipe; remaining: number }
}

export const freshEditionWorkshop = (): EditionWorkshop => ({ materials: 0, owned: [] })
export const isEditionRecipe = (id: unknown): id is EditionRecipe =>
  typeof id === 'string' && Object.hasOwn(EDITION_RECIPES, id) && PARTS_BY_ID.has(id)

export function parseEditionWorkshop(raw: unknown): EditionWorkshop {
  if (!raw || typeof raw !== 'object') return freshEditionWorkshop()
  const saved = raw as Partial<EditionWorkshop>
  const materials = Number.isSafeInteger(saved.materials) ? Math.max(0, Math.min(capacity, saved.materials!)) : 0
  const owned = Array.isArray(saved.owned) ? [...new Set(saved.owned.filter(isEditionRecipe))] : []
  const work = saved.work
  return {
    materials, owned,
    ...(work && isEditionRecipe(work.part) && !owned.includes(work.part) &&
        Number.isSafeInteger(work.remaining) && work.remaining > 0 && work.remaining <= EDITION_RECIPES[work.part].watches
      ? { work: { part: work.part, remaining: work.remaining } } : {}),
  }
}

export function editionPartAvailable(id: string, workshop?: EditionWorkshop) {
  return issued.has(id) || (isEditionRecipe(id) && (workshop?.owned.includes(id) ?? false))
}

export function editionOwnsRig(rig: Rig, workshop?: EditionWorkshop) {
  return RIG_SLOTS.every(slot => rig[slot] === null || editionPartAvailable(rig[slot]!, workshop))
}

export function addEditionMaterials(workshop: EditionWorkshop, amount: number): EditionWorkshop {
  const materials = Math.min(capacity, workshop.materials + amount)
  return materials === workshop.materials ? workshop : { ...workshop, materials }
}

export function editionGroundMaterials(act: EditionMaterialsAct) { return clearMaterials[act] }

export function editionFabricationBlock(workshop: EditionWorkshop, part: EditionRecipe, online: boolean, staffed: boolean) {
  if (workshop.owned.includes(part)) return 'In the fitting library'
  if (workshop.work?.part === part) return 'In fabrication'
  if (!online) return 'Build or power Fabrication'
  if (!staffed) return 'Assign an available Fabrication duty'
  if (workshop.work) return 'Finish the current fabrication order'
  const missing = EDITION_RECIPES[part].materials - workshop.materials
  return missing > 0 ? `Need ${missing} more rig materials` : ''
}

export function orderEditionPart(workshop: EditionWorkshop, part: EditionRecipe, online: boolean, staffed: boolean): EditionWorkshop {
  if (editionFabricationBlock(workshop, part, online, staffed)) return workshop
  const recipe = EDITION_RECIPES[part]
  return { ...workshop, materials: workshop.materials - recipe.materials, work: { part, remaining: recipe.watches } }
}

export function cancelEditionPart(workshop: EditionWorkshop): EditionWorkshop {
  if (!workshop.work) return workshop
  return { ...addEditionMaterials(workshop, EDITION_RECIPES[workshop.work.part].materials), work: undefined }
}

export function advanceEditionWorkshop(workshop: EditionWorkshop, staffed: boolean): EditionWorkshop {
  const work = workshop.work
  if (!work || !staffed) return workshop
  if (work.remaining === 1) return { ...workshop, owned: [...workshop.owned, work.part], work: undefined }
  return { ...workshop, work: { ...work, remaining: work.remaining - 1 } }
}
