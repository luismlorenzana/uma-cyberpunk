# Retired helmet art in retained game archives

Platform source retirement and game CDN retirement have separate storage keys. The coordinator
retired 279 generation-checked Platform objects. The game inventory found 257 copies with the
same digest in retained Ranked and Legacy Preview releases. The selected Edition archive has
zero matching image pins.

## Evidence and scope

The audit compared 60 selected and retained manifests, 46 distinct campaign configs,
141 Edition pages and 1,000 verified Story payloads. It identified 238 retired helmet-only
paths and 19 with surviving bindings. The latter keep their exact keys and generations.
One image can have more than one wardrobe or scene alias. Every binding must be retired for
a path to qualify.

The internal allowlist records exact retired image paths, digests and byte counts. Each
exception is scoped to an immutable Ranked or Legacy Preview archive fingerprint. The
publisher also validates the original image and config rows, rejects surviving or required
bindings and checks each remaining payload normally. Live scene and wardrobe rendering use
approved Standard Base Art, the existing neutral portrait or the builtin fallback. Story,
gameplay and save/archive fingerprints stay byte-exact. Logical detachment writes no image
payloads, and absent image URLs keep their normal response.

Run the normal private publisher from the game root with the audited metadata file:

- Use `pnpm exec tsx scripts/art/detached-media.ts verify <sidecar.json>` to verify every
  exact immutable archive binding.
- Use `pnpm exec tsx scripts/art/detached-media.ts selection` to read the live sidecar generation.
- Use `pnpm exec tsx scripts/art/detached-media.ts select <sidecar.json> <expected-generation>`
  after deployment and readback. This writes the reviewed metadata only.

The ignored receipts in `content/base-art-retirement/` retain exact keys, SHA-256s, bytes,
generations, reference decisions and hosted readback. A new presentation release built from
an eligible archive omits the retired bindings and preserves its Story and gameplay data.

## Closeout

1. Verify the production reader, then cold-open the selected and saved RL1, Ranked and Preview
   releases with every candidate path unavailable. Check the resolved artwork and the exact
   save, archive and current selection pins.
2. Run a generation-guarded removal against just the reviewed game versions. Keep all
   surviving consumers readable. Confirm no live or noncurrent candidate versions remain
   readable and record any storage-policy retention on the removed versions.
3. Read back the exact production selections and reopen the retained books again with the
   original retired objects actually absent.

[Campaign Art publishing](../../technical/campaign-art-publishing.md) · [Edition continuity](../../technical/edition-release-boundary.md)
