import type { SocialMap } from '@cyber/domain'
import { useSocialArt } from '../content/social-art'
import type { LoadedEdition } from './load'
import { useEditionArtUrl } from './looks'

export function useCanonicalMaps(book: LoadedEdition, enabled: boolean) {
  const media = useSocialArt(enabled && book.manifestSha256 ? {
    lane: 'edition', release: book.release.release, manifestSha256: book.manifestSha256,
  } : undefined)
  if (!media?.maps) return undefined
  const { district, deck } = media.maps
  const plan = district && book.catalog.chapters.find(row => row.id === district.chapter)
  const scene = district && book.story.chapters[district.chapter]?.scenes[0]
  return { deck, district: district && plan?.kind === 'home' && plan.party === district.party &&
    scene?.id === district.scene && scene.place === district.place ? district : undefined }
}

export function CanonicalMap({ map, label, actions }: {
  map: SocialMap
  label: string
  actions: Readonly<Partial<Record<string, () => void>>>
}) {
  const src = useEditionArtUrl(map.art)
  if (!src) return null
  return <section aria-label={label} className="canonical-map" data-canonical-map
    style={{ width: `min(100%, 42rem, ${52 * map.art.width / map.art.height}dvh)` }}>
    <img src={src} alt="" width={map.art.width} height={map.art.height} />
    {map.anchors.map(anchor => <button key={anchor.id} type="button" aria-label={anchor.label}
      data-canonical-anchor={anchor.id} disabled={!actions[anchor.id]} onClick={actions[anchor.id]}
      style={{ left: `${anchor.x * 100}%`, top: `${anchor.y * 100}%` }}><span>{anchor.label}</span></button>)}
  </section>
}
