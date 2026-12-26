// This game's API is uma-server's: sign-in, the save, the released content and a health check. Its name is in game.env.
import { serveGame } from '@luismlorenzana/uma-server/game'

await serveGame(process.env)
