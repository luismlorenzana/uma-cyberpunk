// The game: uma-kit's shell with this game's look, words and parts. Everything it does alike in all three games is there.
import '@luismlorenzana/uma-engine/engine.css'
import '@luismlorenzana/uma-engine/themes/cyberpunk.css'
import '@luismlorenzana/uma-life/life.css'
import '@luismlorenzana/uma-life/cyberpunk.css'
import './look.css'
import { GameShell, type GameShellProps } from '@luismlorenzana/uma-kit/game'
import { SETTINGS } from '@luismlorenzana/uma-engine/react'
import { use } from 'react'
import { FIREBASE } from './firebase'
import { EXTENSIONS, GAME, WORDS } from './settings'

// Show the full line on first contact. Saved reading preferences take precedence.
SETTINGS.text = 'whole'

/** An invented scene and the first fight, played until a first pack is released. It's asked for at once, but stays out of the first load. */
const invented = import('./sample').then(({ sample }) => sample())

export default function Game({ registerSW }: Pick<GameShellProps, 'registerSW'>) {
  return <GameShell game={GAME} opening="story/first-day/scene" words={WORDS} extensions={EXTENSIONS} firebase={FIREBASE} sample={use(invented)} {...(registerSW && { registerSW })} />
}
