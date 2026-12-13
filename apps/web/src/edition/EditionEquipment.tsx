import type { Role } from '@cyber/battle'
import { BACK_ROLE, editionRig, editionRigLoadout, editionRigProblem, PARTS_BY_ID, partsFor, rigStats, RIG_SLOTS, SLOT_KIND, SLOT_NAME, STAND_IN_BANDS,
  type Rig, type RigSlot } from '@cyber/domain'
import { useState } from 'react'

export default function EditionEquipment({ role, equipped, xp, save }: {
  role: Role
  equipped?: Rig
  xp: number
  save: (rig?: Rig) => void
}) {
  const active = editionRig(role, equipped)
  const [draft, setDraft] = useState(active)
  const before = rigStats(active, STAND_IN_BANDS, editionRigLoadout(active, xp))
  const next = rigStats(draft, STAND_IN_BANDS, editionRigLoadout(draft, xp))
  const issue = editionRigProblem(role, draft)
  const changed = RIG_SLOTS.some(slot => draft[slot] !== active[slot])
  const delta = (one: number, two: number) => one === two ? String(two) : `${one} → ${two}`
  return <section aria-label="Ground fittings">
    <h3>Ground fittings</h3>
    <p>Charge cap 3 · Load {delta(before.load, next.load)} / {delta(before.capacity, next.capacity)} · Move {delta(before.move, next.move)}
      {' '}· Core HP {delta(before.hp.core, next.hp.core)} · Guard {delta(before.guard, next.guard)}%</p>
    <div className="edition-nav">{RIG_SLOTS.map(slot => {
      const part = draft[slot] ? PARTS_BY_ID.get(draft[slot]!) : undefined
      const options = partsFor(SLOT_KIND[slot]).filter(part => part.slot !== 'back' || BACK_ROLE[part.kind] === role)
      return <label className="edition-field" key={slot}>
        {SLOT_NAME[slot]}
        <select value={draft[slot] ?? ''} onChange={event => {
          const pocket: RigSlot = slot
          setDraft({ ...draft, [pocket]: event.target.value || null })
        }}>
          {['leftHand', 'rightHand', 'coat'].includes(slot) && <option value="">Empty</option>}
          {options.map(part => <option key={part.id} value={part.id}>{part.name}</option>)}
        </select>
        <small>{part?.note}</small>
      </label>
    })}</div>
    {issue && <p role="status">{issue}</p>}
    <div className="edition-nav">
      <button disabled={!!issue || !changed} onClick={() => save(draft)}>Equip fitting</button>
      <button onClick={() => { save(); setDraft(editionRig(role)) }}>Restore issued kit</button>
    </div>
  </section>
}
