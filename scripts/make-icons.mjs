// Export the app's icons from the approved logo, which stays in the private content folder. Only the exports go in git, and
// they're resized from the owner-approved artwork, never redrawn.
//
//   node scripts/make-icons.mjs <logo.png>
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Where the app and its install manifest look for them, under the names uma-kit's `gamePwa` expects. */
export const ICON_DIR = join(dirname(fileURLToPath(import.meta.url)), '../apps/web/public/icons')

export const ICONS = {
  'touch-180.png': 180,
  'icon-192.png': 192,
  'icon-512.png': 512,
  'maskable-512.png': 512,
}

export async function renderIcons(source, out = ICON_DIR) {
  if (!source) throw new Error('Pass the private approved logo PNG: node scripts/make-icons.mjs <source.png>')
  const { default: sharp } = await import('sharp')
  const meta = await sharp(source).metadata()
  if (meta.width !== meta.height || meta.width < 512) throw new Error('The approved logo must be square and at least 512 px')
  mkdirSync(out, { recursive: true })
  for (const [name, size] of Object.entries(ICONS)) {
    const maskable = name.startsWith('maskable-')
    let image = sharp(source).resize(maskable ? 436 : size, maskable ? 436 : size, { kernel: 'lanczos3' }).removeAlpha()
    // The complete emblem fits inside the circular safe area; copied edge pixels keep the background opaque.
    if (maskable) image = image.extend({ top: 38, bottom: 38, left: 38, right: 38, extendWith: 'copy' })
    writeFileSync(join(out, name), await image.png({ compressionLevel: 9, palette: false }).toBuffer())
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  await renderIcons(process.argv[2])
  console.log('Exported the approved app icons.')
}
