// docs/life.md. The evening uses the same picker inside Life. An early start
// consumes the whole second watch, so only Life can commit the invitation.
import { datesWith, mayCallOn, TUNINGS, type LifeState } from '@luismlorenzana/uma-life'
import type { HeroineId } from '@luismlorenzana/uma-engine'
import { DatePicker, useLife } from '@luismlorenzana/uma-life/react'
import { useRef } from 'react'

/** A visit can also be the first place the player sees the offer. Opening and
 * dismissing the picker must leave the visit and both watches untouched. */
export function VisitDate({ heroine, life }: { heroine: HeroineId; life: LifeState }) {
  const sheet = useRef<HTMLDialogElement>(null)
  if (life.part !== 'second' || life.visitsLeft !== TUNINGS.cyberpunk.visits ||
      !mayCallOn(life, 'cyberpunk', heroine) ||
      !datesWith(life, 'cyberpunk', heroine, life.cast[heroine]?.dates?.length ?? 0).length) return null
  return <>
    <button className="ue-button cp-ask-date" onClick={() => sheet.current?.showModal()}>Date</button>
    <dialog className="cp-date-dialog" aria-label="Date" ref={sheet}>
      <button className="ue-button" onClick={() => sheet.current?.close()}>Back</button>
      <Dates heroine={heroine} />
    </dialog>
  </>
}

export default function Dates({ heroine }: { heroine: HeroineId }) {
  const it = useLife()
  const { state, game, go, trouble } = it
  if (!state) return null
  if (state.part !== 'second' || state.visitsLeft !== TUNINGS[game].visits)
    return <p>Keep the second watch free.</p>
  if (!datesWith(state, game, heroine, state.cast[heroine]?.dates?.length ?? 0).length)
    return <p>No dates today.</p>
  return <div className="cp-date">
    <DatePicker it={it} her={heroine} early onBegin={() => go('home')} />
    {trouble && <p role="alert">{trouble}</p>}
  </div>
}
