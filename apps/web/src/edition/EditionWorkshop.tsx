import {
  editionFabricationBlock, editionProjectStatus, editionWatchForecast, EDITION_RECIPES, freshEditionWorkshop, PARTS_BY_ID,
  type EditionRecipe,
} from '@cyber/domain'
import type { EditionProgress } from './progress'

export default function EditionWorkshop({ progress, present, advance, fabricate, cancel }: {
  progress: EditionProgress
  present: string[]
  advance: () => void
  fabricate: (part: EditionRecipe) => void
  cancel: () => void
}) {
  const workshop = progress.workshop ?? freshEditionWorkshop()
  const fabrication = editionProjectStatus(progress.engineering, 'fabrication')
  const staffed = !!editionWatchForecast(progress.engineering, 0, present).assigned.fabrication
  return <section aria-label="Fabrication workshop">
    <h2>Fabrication workshop</h2>
    <p>{workshop.materials} rig materials · {workshop.owned.length} advanced designs in the fitting library</p>
    {fabrication !== 'active' && <p>Bring Fabrication online in Engineering to start work.</p>}
    {fabrication === 'active' && !staffed && <p>Assign an available crew member to Fabrication in Engineering.</p>}
    {workshop.work && <section aria-label="Active order">
      <p>{PARTS_BY_ID.get(workshop.work.part)?.name} · {workshop.work.remaining} {workshop.work.remaining === 1 ? 'watch' : 'watches'} remaining</p>
      <div className="edition-nav"><button disabled={!staffed} onClick={advance}>Advance watch</button>
        <button onClick={cancel}>Cancel and recover materials</button></div>
    </section>}
    <div className="edition-construction-projects">
      {(Object.keys(EDITION_RECIPES) as EditionRecipe[]).map(id => {
        const design = PARTS_BY_ID.get(id)!
        const recipe = EDITION_RECIPES[id]
        const block = editionFabricationBlock(workshop, id, fabrication === 'active', staffed)
        return <section key={id} aria-label={design.name}><h3>{design.name}</h3><p>{design.note}</p>
          <p>{recipe.materials} materials · {recipe.watches} {recipe.watches === 1 ? 'watch' : 'watches'}</p>
          {block ? <p>{block}</p> : <button onClick={() => fabricate(id)}>Fabricate {design.name}</button>}
        </section>
      })}
    </div>
  </section>
}
