# Uma Cyberpunk's app

uma-kit's shell with this game's look, words and parts. `pnpm --filter web dev` runs it on http://127.0.0.1:5214, and
`pnpm --filter api dev` runs its API beside it. Without the API it says it's offline, and plays on. Until a first pack is released
it plays an invented story, on the live site too: uma-engine's scene with the first fight in it (`src/sample.ts`).

| File | What |
|---|---|
| `src/settings.ts` | The game's words, and its parts in order: Life, the battle, pictures drawn by code |
| `src/look.css` | What this game adds to uma-engine's Cyberpunk theme: the magenta, and the title |
| [`src/battle/`](src/battle/README.md) | The fight: its board, its taps, what's said on the channel, and how to open any of them while you're building |
| `src/Game.tsx` | The shell, dressed |
| `src/firebase.ts`, `.env.production` | Sign-in. The values are the web app's public ones, from `infra/site.sh` |
| `scripts/check-words.mjs`, `scripts/check-feel.mjs`, `scripts/check-play.mjs` | What holds it to uma-platform's `docs/ux.md`: the words, with `lint`, and in Chrome, with `build`, every screen, then the game from its title as a person plays it. The playthrough wins the first fight, and loses it in a second game. `pnpm --filter web play --packs <folder>` plays a real pack instead |
| `src/friends-only.test.ts` | A Heroine the content marks as not courted gets no courting picture, whatever's asked for |
| `public/icons/` | The approved emblem at each size, from `scripts/make-icons.mjs` |

**The words** are short, dry and plain, as the canon's `pages/voice.md` asks. The player is the Captain in other people's mouths
(`games/cyberpunk/index.md`, "For writers"). Her bar is called Morale, a word uma-life brings, and no scene ever says it.
