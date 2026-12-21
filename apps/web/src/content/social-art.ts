import { useEffect, useState } from 'react'
import { SOCIAL_ART_POINTER, parseSocialArt, sameSocialScope, type SocialArt, type SocialScope } from '@cyber/domain'
import { CONTENT } from './client'
export { facings, parseSocialArt, placeSocialCrew, socialSplash, walkingSet,
  type SocialArt, type SocialImage, type SocialPlacement, type SocialScope, type WalkSet } from '@cyber/domain'

const sha = /^[a-f0-9]{64}$/
const whole = (value: number) => Number.isSafeInteger(value) && value >= 0

export function useSocialArt(scope?: SocialScope) {
  const [result, setResult] = useState<SocialArt>()
  const lane = scope?.lane, release = scope?.release, manifestSha256 = scope?.manifestSha256
  useEffect(() => {
    if (!lane || !release || !manifestSha256) return
    const expected = { lane, release, manifestSha256 }
    let active = true
    const decode = (bytes: Uint8Array) => JSON.parse(new TextDecoder().decode(bytes))
    void CONTENT.pack(SOCIAL_ART_POINTER).then(async bytes => {
      const index = decode(bytes) as { schemaVersion: 1; catalogs: (SocialScope & { path: string; sha256: string; bytes: number })[] }
      const pins = index?.schemaVersion === 1 && Array.isArray(index.catalogs) ? index.catalogs.filter(pin => sameSocialScope(pin, expected)) : []
      const pin = pins[0]
      if (pins.length !== 1 || !pin || !sha.test(pin.sha256) || pin.path !== 'campaign/files/pack.' + pin.sha256 + '.json' ||
          !whole(pin.bytes) || pin.bytes < 1 || pin.bytes > 4 * 1024 * 1024) return
      const catalog = parseSocialArt(decode(await CONTENT.pack(pin.path, pin)), expected)
      if (active) setResult(catalog)
    }).catch(() => {})
    return () => { active = false }
  }, [lane, release, manifestSha256])
  return scope && result && sameSocialScope(result, scope) ? result : undefined
}
