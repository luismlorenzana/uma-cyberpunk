// The game: uma-kit's shell with this game's look, words and parts. Everything it does alike in all three games is there.
import '@luismlorenzana/uma-engine/engine.css'
import '@luismlorenzana/uma-engine/themes/cyberpunk.css'
import '@luismlorenzana/uma-life/life.css'
import '@luismlorenzana/uma-life/cyberpunk.css'
import './look.css'
import { GameShell, type GameShellProps } from '@luismlorenzana/uma-kit/game'
import { use } from 'react'
import { FIREBASE } from './firebase'
import { EXTENSIONS, GAME, WORDS } from './settings'

/** An invented scene, played until a first pack is released. It's asked for at once, but stays out of the first load. */
const sample = import('@luismlorenzana/uma-engine/sample').then(({ samplePack }) => samplePack(GAME))

export default function Game({ registerSW }: Pick<GameShellProps, 'registerSW'>) {
  return <GameShell game={GAME} words={WORDS} extensions={EXTENSIONS} firebase={FIREBASE} sample={use(sample)} {...(registerSW && { registerSW })} />
}
