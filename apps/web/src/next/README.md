# The new edition, at `/next`

The game rebuilt on `@luismlorenzana/uma-engine`, beside the live one (uma-platform P260). The same shell runs in Uma Farm, Uma
Quest and Uma Cyberpunk. The plan is uma-platform's `docs/ecosystem/moving-over.md`, and the shapes are `contracts.md` beside it.

- **To see it:** start this game's API and web app, then open http://localhost:5214/next. Signed in, it's at `/next` on the
  live site too. Nothing links to it.
- **What's here:** `settings.ts` (this game's words, and where other parts plug in), `NextGame.tsx` (sign-in and the shell) and
  the tests. The rest is in the packages. Don't copy it here; ask the Uma Engine session for a change.
- **Sound** is off in all three games, by one switch in uma-engine. Anything here that makes its own asks `useNext().hasSound`.
- **Adding a screen:** the RPG adds `src/rpg/next.tsx` and nothing here changes. Take nothing new from react-router in it.
- **Saves:** the device's `uma-cyberpunk-next` database and `/api/next/save`. A live save is never read, moved or written.
- **Content:** `/api/next/content`, from `campaign/cyberpunk/next/` in the private bucket, or the ignored `content/next/` folder here.
  With nothing published, a small invented scene plays. No names or story go in this folder.
- **The live edition** is `src/edition`, and stays as it is until the owner says switch.
