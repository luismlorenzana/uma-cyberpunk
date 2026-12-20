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
