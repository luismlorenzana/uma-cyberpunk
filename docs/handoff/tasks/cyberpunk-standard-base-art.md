# Cyberpunk standard Base Art and legacy retirement

Integrate the approved standard Cyberpunk Base Art selection into Campaign Edition and the installed four-act Ranked game. Follow the shared authoring outfit taxonomy by Cyberpunk local Base Art number and stable Ranker actor ID. [Campaign Art publishing](../../technical/campaign-art-publishing.md) · [Edition continuity](../../technical/edition-release-boundary.md)

## Live dependency families

| Family | Game scope and disposition |
| --- | --- |
| `character-art/uma-cyberpunk/<board>/base-art/board-index.json` | Canonical standard producer metadata for UMA, GEN, HSR, WUWA and ZZZ. Keep selected media and projected indexes. |
| `art/universes/cyberpunk/index.json` and `images/` | Legacy character looks and other classes. Replace the player-facing Base Art reader with exact standard selection and the official master-data fallback. Inspect each candidate by exact reference and class. |
| `art/universes/cyberpunk/portraits/`, `profiles/`, `scene-splashes/` and `combat-sprites/` | Expressions, crop inputs, scene art and sprite content. Preserve their pinned recipes. A sprite format key is independent of the retired slot 06. |
| `enemy-art/cyberpunk/` | Separate hostile and returned-character art. Preserve exact enemy and story consumers. |
| `campaign/cyberpunk/campaign/` and `edition/` | Ranked and RL1 selection, immutable manifests and referenced payloads. Keep all authenticated save and archive entry paths. Classify old media pins as retained archive dependencies even when a live renderer retires them. |

## Admission and retirement

- Take the coordinator's standard-only handoff with exact board index digests, Ranker revision, actor crosswalk and each asset's approved local number, source outfit, path, digest and size. The shared board projection preserves the media pins and leaves the outfit fields in the handoff.
- Verify the scoped game Art release and the installed Crew Book and Ranked wardrobe. Use approved Spring, date and combat contexts where selected, and fall back to an eligible pinned recipe, official master data or the built-in renderer as appropriate. Keep UC43 approval separate.
- Record exact keys, generations, checksums and reference classes in ignored technical evidence. The coordinator retires only a proven obsolete standard key with zero active consumers and no retained archive, recipe or other scope dependency.
- Verify normal Ranked and Edition entry, saved dialogue and combat reopen, and archived replay against the exact previous Story pins with obsolete legacy look objects unavailable. A future archive refresh keeps Story/gameplay fingerprints, carries the verified predecessor and uses its existing adoption and rollback path.

## Initial audit

The standard board projection reports 1,092 Base Art references across 177 actors at Ranker revision 1664. The legacy look, expression and enemy indexes report 346 rows, 1,538 bases and 1,257 rows respectively. These counts describe the indexes. The approved handoff is needed for per-slot coverage and retirement classification.

The scoped legacy metadata inventory classified 171 paths, including 57 retired slot-06 records and 114 earlier standard aliases. Twenty-one original legacy keys are still present. The relocation records and exact digests remain tied to published release or compatibility references in this snapshot. The deletion allowlist is empty. The ignored receipt at `content/base-art-retirement/retirement-inventory.json` carries exact keys, generations, checked digest references and classifications.

## Game publisher commands

Run from Cyberpunk with the coordinator's private standard-only handoff. The board files must match the approved SHA-256 pins. The game stages only content-addressed Campaign payloads and changes only its separate `campaign/base-art.json` pointer.

```sh
pnpm exec tsx scripts/art/base-art.ts selection
pnpm exec tsx scripts/art/base-art.ts audit <standard-handoff.json>
pnpm exec tsx scripts/art/base-art.ts stage <standard-handoff.json>
pnpm exec tsx scripts/art/base-art.ts verify <selection.json>
pnpm exec tsx scripts/art/base-art.ts select <standard-handoff.json> <expected-generation>
```

Save the `selection` object from a stage receipt as the private verification input. Selection revalidates the latest exact producer pins and verifies all staged payloads. Restoring a previous game Art selection uses that exact staged manifest and the current game Art generation. The shared Platform indexes and both Story pointers follow their own procedures.

Edition board bindings use the exact seat and franchise board. Ranked uses the exact string or integer Story speaker. Standard portrait context follows an explicit outfit where authored. The wardrobe also exposes the four seasons, four date slots, both armor slots and Pilot Suit when approved. Scene compositions, expression crops, ship cinematics, board backgrounds and sprite animations keep their own renderers.
