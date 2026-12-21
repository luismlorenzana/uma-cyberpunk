export function retiredSaveWritesDisabled(config?: { get(key: string): unknown }) {
  return config?.get('CYBER_RETIRED_SAVE_WRITES_DISABLED') === '1' ||
    config?.get('PERSISTENCE') === 'firestore' && config.get('CYBER_EDITION_SAVE_ENABLED') === '1'
}
