// Her line about the ship or the run, the day it's hers to tell (docs/ship.md, "The ship's stores"): the pack's, or the game's words.
import { useGame } from '@luismlorenzana/uma-engine/react'
import { useEffect, useState } from 'react'
import { shipLine, type ShipLine } from './lines'

export function ShipSays({ id, kind }: { id: string; kind: ShipLine | undefined }) {
  const { library } = useGame()
  const [said, setSaid] = useState<string>()
  useEffect(() => {
    if (!kind) return
    let live = true
    void shipLine(library, kind, id).then((line) => { if (live) setSaid(line) })
    return () => { live = false }
  }, [library, kind, id])
  return kind && said ? <p className="cp-ship-says" data-says={kind}>{said}</p> : null
}
