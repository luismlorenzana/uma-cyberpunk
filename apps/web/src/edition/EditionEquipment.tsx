import type { Role } from '@cyber/battle'
import { BACK_ROLE, editionRig, editionRigBands, editionRigLoadout, editionRigProblem, editionOwnsRig, PARTS_BY_ID, partsFor, rigStats, RIG_SLOTS, SLOT_KIND, SLOT_NAME,
  type EditionWorkshop, type Rig, type RigSlot } from '@cyber/domain'
import { useState } from 'react'

export default function EditionEquipment({ role, equipped, xp, recovery = 0, workshop, save }: {
  role: Role
  equipped?: Rig
  xp: number
  recovery?: number
  workshop?: EditionWorkshop
  save: (rig?: Rig) => void
}) {
  const active = editionRig(role, equipped, workshop)
  const [draft, setDraft] = useState(active)
  const bands = editionRigBands(recovery)
  const before = rigStats(active, bands, editionRigLoadout(active, xp))
  const loadout = editionRigLoadout(draft, xp)
  const next = rigStats(draft, bands, loadout)
  const issue = !editionOwnsRig(draft, workshop) ? 'Fabricate this part in the Workshop first.' : editionRigProblem(role, draft)
  const changed = RIG_SLOTS.some(slot => draft[slot] !== active[slot])
  const delta = (one: number, two: number) => one === two ? String(two) : `${one} → ${two}`
  return <section aria-label="Ground fittings">
    <h3>Ground fittings</h3>
    {recovery > 0 && <p>Recovering · {recovery} {recovery === 1 ? 'watch' : 'watches'} remaining · current HP shown below</p>}
    <p>Charge cap 3 · Load {delta(before.load, next.load)} / {delta(before.capacity, next.capacity)} · Move {delta(before.move, next.move)}
      {' '}· Core HP {delta(before.hp.core, next.hp.core)} · Guard {delta(before.guard, next.guard)}%</p>
    <div className="edition-nav">{RIG_SLOTS.map(slot => {
      const part = draft[slot] ? PARTS_BY_ID.get(draft[slot]!) : undefined
      const advanced = (workshop?.owned ?? []).flatMap(id => PARTS_BY_ID.get(id) ?? [])
      const options = [...partsFor(SLOT_KIND[slot]), ...advanced.filter(part => part.slot === SLOT_KIND[slot])]
        .filter(part => part.slot !== 'back' || BACK_ROLE[part.kind] === role)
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
    {next.weapons.length > 0 && <ul>{next.weapons.map(weapon => {
      const mount = weapon.mount === 'Left hand' ? loadout.leftHand : weapon.mount === 'Right hand' ? loadout.rightHand : loadout.back.weapon
      return <li key={weapon.mount}>{weapon.name} · {mount?.kind === 'weapon' ? mount.range.join('–') : '1'} tiles · {weapon.hits} × {weapon.damage} · {weapon.hit}% base hit</li>
    })}</ul>}
    {issue && <p role="status">{issue}</p>}
    <div className="edition-nav">
      <button disabled={!!issue || !changed} onClick={() => save(draft)}>Equip fitting</button>
      <button onClick={() => { save(); setDraft(editionRig(role)) }}>Restore issued kit</button>
    </div>
  </section>
}
