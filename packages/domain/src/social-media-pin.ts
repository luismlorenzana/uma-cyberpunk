export type SocialMediaPin = { sha256: string; bytes: number }

export function socialMediaPin(value: unknown): value is SocialMediaPin {
  const pin = value as Partial<SocialMediaPin> | null
  return !!pin && typeof pin.sha256 === 'string' && /^[a-f0-9]{64}$/.test(pin.sha256) &&
    typeof pin.bytes === 'number' && Number.isSafeInteger(pin.bytes) && pin.bytes > 0 && pin.bytes <= 4 * 1024 * 1024
}

export const socialMediaPath = (pin: SocialMediaPin) => 'campaign/files/pack.' + pin.sha256 + '.json'
