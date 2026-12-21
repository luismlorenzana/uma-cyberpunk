# Canonical Homestretch launch and retirement plan

The canonical launch uses the authored UC43 Edition book with 40 parties and 200 Heroines. It uses the existing Act I objectives, shared sister-party boarding, relationship scenes and Operations progression. Captain’s Calendar and Operations have separate watches.

## Entry and saves

- The installed Edition build opens the canonical title at the existing `/campaign` start URL. Review builds can also use `VITE_CYBER_CANONICAL_ENTRY=1`. The installed app keeps its existing manifest ID and scope. The canonical browser routes lead to the title and game. Ranked and review routes remain available in the separate default build.
- Play creates a named Captain with they, she or he pronouns. The title offers Continue, Profile, Settings and Save & Sync. The device and cloud use `cyber.edition.canon.v1.<party>.<canon>.authored`. The profile pins a published authored book before play. Already-started chapters, conversations, Operations and recorded memories reopen against their own pins.
- The recommended route starts at the first party leader’s accepted Home prologue in Rainward. The native chapter requirements lead through Errand, Reunion, both sister parties’ Act I Lieutenants and shared boarding, then First Days Aboard and the Captain’s first personal bond. Chapters retains all 200 accepted Home prologues as player choices.
- The four main destinations are District or Homestretch, Calendar, Heroines and Chapters. Operations is reachable from Chapters and the Bridge. Heroines uses the existing Crew Book and relationship rules. The Calendar opens after the shared boarding gate. The first shared boarding records the Homestretch deck as the return location. Later boarding preserves the current location. Opening a place leaves both watches alone.
- Canonical picked and booked dates use an eligible Free watch and reserve its Night. The picker offers the available booking times outside that watch. Both paths share each Heroine’s limit. The installed accepted book uses the weekly limit. An approved daily route uses the Captain’s Calendar day for the same quota. Stay and decline both count as a completed date. Goodnight frees only the Night reserved by that date. A resumed date uses its existing transaction. Starting a picked date consumes its own appointment if it is due now and preserves other valid future appointments. Calendar lists paused visits before the date catalogue and identifies booked Nights. The catalogue lists dates for crew aboard, filters by partner and shows the venue from the signed chapter. Each completed booked date keeps a separate Journal replay by its starting watch, including when the same date recurs in another week. New booked dates keep the verified social-art revision or native fallback in the run and its replay.
- Heroines links to the selected heroine’s Chapters, including after boarding. Canon displays Met after discovery, Friend after her Captain contact, then Trusted, Dating and True Love from the existing affirmative milestones. The legacy saved claims and native Morale stay separate.
- A completed Lark chapter gives access to the same-world personal ending venue when that ending requires Lark. Heroines still checks the signed ending and the same heroine’s relationship claim. Playing the ending keeps Homestretch at its recorded port and uses the independent personal journal outcome.

The in-game Menu opens Journal, Profile, Settings and Title. Journal reads settled memories, chapters, Bridge clearances and ground victories. A memory reopens its recorded branch through the pinned archive reader. Settings contains Save & Sync. The four gameplay destinations stay in place while the menu is open.

## Installed acceptance route

1. Open the installed app at `/campaign`, name the Captain and begin the recommended Rainward Home prologue. Pause at a choice and reopen the same book and recorded answers. Check a second seat through Chapters with the same profile.
2. Follow the native Home, Errand, Reunion and Act I objectives through shared boarding. Reach the Homestretch, complete First Days Aboard and open the authorized deck conversation from Heroines. Check that its receipt reopens by exact release.
3. Use the Bridge to hand off to Operations. Open the available capital sortie and linked ground board on the same profile. Reopen the frozen crew and deployment. Settle and return with the pre-launch Captain’s watch and an advanced Operations watch.
4. Verify the prior canonical save opens before an update is offered. Preserve a device backup at a safe checkpoint, then adopt a verified successor and reopen the predecessor’s pinned history. Verify the migrated app’s manifest ID, scope and start URL on an existing installation as well as a clean install.

`CanonicalEntry.test.tsx` covers the launcher, all 200 invented prologues, the persisted Captain, the chapter and deck dialogue, Operations handoff, and release adoption. The API tests exercise the canonical slot alongside Edition and Ranked for one account. Run signed acceptance against the installed route separately from invented coverage.

Canonical NPC dialogue uses the authored speaker name and words. Non-playable ground units use named board markers with the existing targets and status. Playable Heroines retain their approved art. The existing social-media publisher stages Standard Art for the exact Edition book. The district image resolves only for its matching Home chapter, scene and place. Homestretch’s map appears after shared boarding. Before boarding Heroines opens the local cast and chapters. The native buttons remain available if an image cannot load. Keep art masters, private bindings and signed receipts out of the build.

## Retirement sequence

1. Verify the clean and retained canonical profiles, pinned Story and Operations recovery, and rollback. Verify older shortcuts and both conventional and canonical PWA builds. Keep all existing cloud data during this step.
2. After the hosted canonical profile smoke passes, deploy the read-only policy for the existing Firestore-backed installed Edition configuration. Verify old save endpoints return `410` before any rescue or commit can recreate retired data. The historical edition slot, Ranked, Pilot, deck campaign and unscoped save reads remain available for verification. Canonical writes still require the matching explicit scope, a valid Captain and the exact book pin.
3. Reconcile a separate exact save inventory with the deployed readers and the verified rollback scope before any separately scheduled purge. Keep the canonical slot and shared archive objects out of the purge. The guard uses the existing production configuration. `CYBER_RETIRED_SAVE_WRITES_DISABLED=1` also enables it in isolated tests.

### Retired device copies

The installed app checks for retired device copies after the authenticated Canon book and save settle. A fresh read of the exact Canon slot must match the named, book-pinned device snapshot and its backup revision, or confirm revision zero alongside an empty device slot. The cleanup uses a same-origin Web Lock and the active service worker's window inventory. An additional open game window, an older worker, an unavailable browser API, or a changing save defers cleanup until a later launch, return to the app, or worker update. The check reads the backup through the regular signed API.

- IndexedDB scope includes `uma-cyberpunk`, `uma-cyberpunk-campaign`, `uma-cyberpunk-campaign-pilot`, and `uma-cyberpunk-campaign-four-act`. Remove the same owner's `save/main` and their `safety` rows. Keep the databases, other accounts' rows, and the `campaign` content store.
- Local storage scope includes `cyber.edition.v1.<party>.<canon>.authored.owner.<uid>` and its `.backup`, `.recovery`, and `.before.<release>` keys. Keep Canon and ownerless progress, frame and sandbox data, authoring, release pointers, portraits and other media, preferences, and auth data. Cloud records follow the separate retirement sequence above.

| Scope | Dependencies to preserve |
| --- | --- |
| Installed entry | Keep PWA app ID, scope, signed auth, update handling and service worker navigation exclusions. Verify the `/campaign` shortcut in both old and new installations. |
| Ranked and review code | Trace the installed module graph before removing unreachable legacy screens. `ScenePlayer.tsx` still reads the common game store for its legacy default Captain. Edition shares tactics, battle sessions and objective helpers with the legacy runtime. Keep the shared art, portrait, stage and dialogue components. |
| Save services | Keep the scoped Edition service, profile and transaction pins, CAS revision checks, owner scope, and archive readers. Track old device keys and cloud scopes independently through the retirement window. |
| Story and media | Keep the shared selection and immutable readers in `apps/api/src/story/story-pack.ts` and continuity checks in the existing Edition publishers. Track RL1, UC43, Ranked and Preview dependencies by immutable release and media scope. |

## Delivery

Protected CI runs the default build and `pnpm build:canonical`. The canonical check writes isolated build output, checks the /campaign PWA identity, confirms the canonical screen and title exist, and verifies the Ranked screen and legacy boot are absent from the module graph. Record protected checks and the signed parent readback on the draft PR. The existing installed Edition production build publishes the canonical shell through the protected workflow. Verify hosted owner sign-in and canonical save recovery before enabling the old-write guard in a second protected change. Verify authenticated old-write rejection before coordinating any purge. For rollback, restore the previous save-policy source through a protected PR before restoring an older installed entry. Preserve the Story and Base Art selectors during the shell change.
