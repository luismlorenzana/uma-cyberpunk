export const installedEditionEnabled = import.meta.env.VITE_CYBER_INSTALLED_EDITION === '1'
export const canonicalEntryEnabled = installedEditionEnabled || import.meta.env.VITE_CYBER_CANONICAL_ENTRY === '1'
