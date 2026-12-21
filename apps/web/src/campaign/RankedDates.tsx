import { campaignSpeaker, type RankedDateReceipt, type Save, type Speaker } from '@cyber/domain'
import { nameOf } from '../story/runner'
import { campaignControl } from './CampaignQuestRow'
import type { LoadedCampaign } from './load'
import { rankedDateBlock } from './picked-dates'

export function RankedDates({ loaded, save, actor, start, replay }: {
  loaded: LoadedCampaign; save: Save; actor?: Speaker
  start: (route: string, venue: string) => void; replay: (receipt: RankedDateReceipt) => void
}) {
  const routes = (loaded.book.dates ?? []).flatMap(date => {
    const speaker = campaignSpeaker(loaded.book.allies, date.companion)
    return actor === undefined || actor === speaker ? (date.routes ?? []).map(route => ({ route, speaker })) : []
  })
  const memories = (save.campaignDay.dateReceipts ?? []).filter(receipt => actor === undefined || routes.some(row => row.route.id === receipt.route))
  return <section aria-label="Dates" className="space-y-2 p-3">
    <h2 className="font-bold">Dates</h2>
    {!routes.length && <p>No authored dates in this book.</p>}
    <ul className="space-y-2">{routes.flatMap(({ route, speaker }) => route.venues.map(venue => {
      const reason = rankedDateBlock(save, loaded, route.id, venue)
      const place = loaded.book.supply?.ports.find(port => port.id === venue)?.name ?? venue
      return <li key={route.id + ':' + venue} className="rounded-lg bg-white/5 p-2">
        <strong>{route.title}</strong><p>{nameOf(loaded.book.story, speaker)} · {place}</p>
        {reason && <p>{reason}</p>}
        <button type="button" className={campaignControl} disabled={!!reason} onClick={() => start(route.id, venue)}>Start date</button>
      </li>
    }))}</ul>
    {memories.length > 0 && <ul aria-label="Date memories">{[...memories].reverse().map(receipt =>
      <li key={receipt.instance}><button type="button" className={campaignControl} onClick={() => replay(receipt)}>
        Replay {routes.find(row => row.route.id === receipt.route)?.route.title ?? 'saved date'}
      </button></li>)}</ul>}
  </section>
}
