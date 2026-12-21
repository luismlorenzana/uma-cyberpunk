import { useEffect, useState } from 'react'
import { SOCIAL_ART_POINTER, parseSocialArt, sameSocialScope, socialMediaPath, socialMediaPin, type SocialArt,
  type SocialMediaPin, type SocialScope } from '@cyber/domain'
import { CONTENT } from './client'
export { facings, parseSocialArt, placeSocialCrew, socialSceneParticipants, socialSplash, walkingSet,
  type SocialArt, type SocialImage, type SocialMediaPin, type SocialPerson, type SocialPlacement, type SocialScope, type WalkSet } from '@cyber/domain'

const decode = (bytes: Uint8Array): unknown => JSON.parse(new TextDecoder().decode(bytes))

async function selectedMedia(scope: SocialScope): Promise<SocialMediaPin | undefined> {
  const index = decode(await CONTENT.pack(SOCIAL_ART_POINTER)) as {
    schemaVersion: 1; catalogs: (SocialScope & SocialMediaPin & { path: string })[]
  }
  const pins = index?.schemaVersion === 1 && Array.isArray(index.catalogs) ? index.catalogs.filter(pin => sameSocialScope(pin, scope)) : []
  const pin = pins[0]
  return pins.length === 1 && pin && socialMediaPin(pin) && pin.path === socialMediaPath(pin) ?
    { sha256: pin.sha256, bytes: pin.bytes } : undefined
}

function readMedia(scope: SocialScope, pin: SocialMediaPin) {
  const path = socialMediaPath(pin)
  return CONTENT.pack(path, { path, ...pin }).then(bytes => parseSocialArt(decode(bytes), scope))
}

/** Freeze either the verified immutable media revision or the native fallback before starting a date. */
export async function captureDateArt(scope?: SocialScope): Promise<SocialMediaPin | null> {
  if (!scope) return null
  try {
    const pin = await selectedMedia(scope)
    if (!pin) return null
    await readMedia(scope, pin)
    return pin
  } catch { return null }
}

export function useSocialArt(scope?: SocialScope, pinned?: SocialMediaPin | null) {
  const [result, setResult] = useState<{ identity: string; catalog: SocialArt }>()
  const lane = scope?.lane, release = scope?.release, manifestSha256 = scope?.manifestSha256
  const hash = pinned?.sha256, bytes = pinned?.bytes
  const disabled = pinned === null
  const identity = JSON.stringify([lane, release, manifestSha256, hash, bytes])
  useEffect(() => {
    if (!lane || !release || !manifestSha256 || disabled) return
    const expected = { lane, release, manifestSha256 }
    let active = true
    const read = async () => {
      const pin = hash === undefined && bytes === undefined ? await selectedMedia(expected) : { sha256: hash, bytes }
      if (!socialMediaPin(pin)) return
      const catalog = await readMedia(expected, pin)
      if (active) setResult({ identity, catalog })
    }
    void read().catch(() => {})
    return () => { active = false }
  }, [lane, release, manifestSha256, identity, disabled, hash, bytes])
  return !disabled && result?.identity === identity ? result.catalog : undefined
}
