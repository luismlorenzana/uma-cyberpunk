import type { ArtResolver } from '@luismlorenzana/uma-engine'
import type { RunningGame } from '@luismlorenzana/uma-engine/react'
import { seasonalSprite, exactArt } from '@luismlorenzana/uma-life'
import { cardFigure, sheetFigure } from '@luismlorenzana/uma-stage/place'

/** The shared resolver owns the slot, sheet metadata and signed file address. PlaceView
 * falls back to a plain card if decoding fails. No roster entry means the player. */
export function deckFigures(art: ArtResolver, files: RunningGame['files'], cast: Readonly<Record<string, unknown>>, day: number) {
  return async (subject: string) => {
    if (!Object.hasOwn(cast, subject)) return cardFigure(null)
    const page = exactArt(art, seasonalSprite({ day }, subject, 'walk'))
    if (!page || page.hold || !page.sheet) return cardFigure(null)
    const image = new Image()
    image.src = page.signed ? await files.picture(page.url) : page.url
    await image.decode()
    return sheetFigure(image, page.sheet)
  }
}
