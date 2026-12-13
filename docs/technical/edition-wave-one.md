# Edition Prologue and Act I

GH2 loads accepted NE1 and NE2 through the GH1 importer. All 50 parties can play 250 Home chapters, 250 Errands, 50 reunions, 150 Act I operations and 25 shared boardings across five systems. NE2 supplies the wave-one scene-ending trims and the corrected party 10 escort brief. A Home visit follows one choice and the closing scene. Each boarding requires both sister parties' lieutenant operations and offers the Captain's first response before committing both aboard flags.

## Private preview release

Use the accepted Story snapshot for chapters, casting and registers, and the matching world files. Keep these and the output under ignored content. A release records the Story revision as a SHA-256 digest over the sorted paths and byte hashes of the private inputs. The check and pack commands also report the compiled scenario digest, which identifies the game boards independently. Selection verifies every payload page.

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

The later waves add twenty district boards. Each sister party has its own deployment, point of defense, rescue position and opposing force. The importer allows supporting speakers from the same party in a member's Home or Errand. Sister-party flags and the exact five combat seats continue to come from the frozen plan.

An updated selection uses the same authored save key when the roster and canon pins match. Keep immutable archives accessible so a chapter already in progress can resume on the release where it started.
