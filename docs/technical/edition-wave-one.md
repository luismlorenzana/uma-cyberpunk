# Edition wave one

GH2 loads the accepted NE1 revision through the GH1 importer. Ten parties across five systems can play 50 Home chapters, 50 Errands, ten reunions, thirty Act I operations and five shared boardings. A Home visit follows one choice and the closing scene. Each boarding requires both sister parties' lieutenant operations and offers the Captain's first response before committing both aboard flags.

## Private preview release

Use the accepted Story snapshot for chapters, casting and registers, and the matching world files. Keep these and the output under ignored content. A release records the Story revision as a SHA-256 digest over the sorted paths and byte hashes of the private inputs. The pack also records scenario input hashes, when supplied, and verifies the payload pages when it is selected.

```powershell
pnpm campaign:edition check --dir <private-source>
pnpm campaign:edition pack <edition-release> --dir <private-source> --out <private-pack-root>
pnpm campaign:edition select <edition-release> --out <private-pack-root>
pnpm --filter @cyber/web exec vite build --mode edition-preview
```

Set the private API's `CYBER_EDITION_PACK_DIR` to the pack root. Serve the built web preview on loopback at `/campaign/edition` with the edition content API on the same origin. The authored preview and the GH1 frame have separate device saves. Each paused operation retains its original edition release. The default web build opens `/campaign` and excludes the edition route.

## The Act I boards

The chapter ID selects the layout. Story supplies the objective, full briefing, civilian cast and boss slugs. The boards set routes, elevation, cover, hazards and initial positions. The formations distinguish Chorus and Mute positions and equipment, based on how each people fights. A Story boss slot always deploys that named opponent. A holding action can require surviving the clock while a named lieutenant is present.

Rescues use **Open Collar** from an adjacent tile. The civilian stays in place and cannot be attacked or damaged. Opening the latch wins the objective and the Story aftermath plays. An escort uses the party seat named in the brief, with the other four seats also deployed. The scenario check rejects objective changes, unknown opponents, invalid escort seats, missing civilian bindings and missing boards. Terrain and cover represent the playable routes in the briefs. Dialogue carries the civilian movement and named withdrawals after victory.

## Later Story waves

The same importer validates the wave-one text trim and later chapters. Keep the existing layouts and supply one scenario per newly authored Act I mission in the private scenario directory. Use the same rank-and-file formation and victory checks before selecting a new edition release. Record review and release evidence locally.
