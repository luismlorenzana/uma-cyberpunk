// docs/life.md. The evening uses the same picker inside Life. An early start
// consumes the whole second watch, so only Life can commit the invitation.
import { datesWith, TUNINGS } from '@luismlorenzana/uma-life'
import type { HeroineId } from '@luismlorenzana/uma-engine'
import type { Life } from '@luismlorenzana/uma-life/react'
import * as shared from '@luismlorenzana/uma-life/react'
import type { ComponentType } from 'react'
import './dates.css'

// The installed reader can precede the picker during a rolling package release.
interface PickerApi {
  useLife: () => Life
  DatePicker: ComponentType<{ it: Life; her: HeroineId; early?: boolean; onBegin?: (activity: number) => void }>
}
const { DatePicker, useLife } = shared as typeof shared & PickerApi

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
