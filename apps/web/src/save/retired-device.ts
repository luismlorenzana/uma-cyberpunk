import { parseEditionProgress, type EditionProgress } from '../edition/progress'
import { SAVE_DATABASES, type SafetyCopy, type SaveRow } from './db'

const canonicalSlot = /^cyber\.edition\.canon\.v1\.\d+\.\d+\.authored$/
const retiredEditionKey = /^cyber\.edition\.v1\.\d+\.\d+\.authored\.owner\.([A-Za-z0-9_-]+)(?:\.(?:backup|recovery|before\.[a-z0-9][a-z0-9-]{0,63}))?$/

export interface RetiredDeviceSavesResult {
  removed: number
  incomplete: boolean
}

async function removeRankedRows(name: string, uid: string, stillCurrent: () => boolean): Promise<number> {
  // Dynamic mode opens an existing DB without installing, upgrading, or clearing its schema.
  const { default: Dexie } = await import('dexie')
  const db = new Dexie(name)
  try {
    await db.open()
    const saves = db.table<SaveRow, string>('save')
    const safety = db.table<SafetyCopy, number>('safety')
    return await db.transaction('rw', saves, safety, async () => {
      const row = await saves.get('main')
      if (!stillCurrent()) throw new Error('Canon save changed')
      const ownSave = row?.uid === uid
      if (ownSave) await saves.delete('main')
      const copies = await safety.where('uid').equals(uid).delete()
      if (!stillCurrent()) throw new Error('Canon save changed')
      return Number(ownSave) + copies
    })
  } catch (error) {
    if (error instanceof Error && error.name === Dexie.errnames.NoSuchDatabase) return 0
    throw error
  } finally {
    db.close()
  }
}

export async function removeRetiredDeviceSaves({ uid, slot, device, snapshot, remote, stillCurrent }: {
  uid: string
  slot: string
  device: string
  snapshot: EditionProgress
  remote: { key: string | null; revision: number; progress: EditionProgress | null }
  stillCurrent: () => boolean
}): Promise<RetiredDeviceSavesResult | undefined> {
  if (!stillCurrent() || !/^[A-Za-z0-9_-]{1,128}$/.test(uid) || !canonicalSlot.test(slot) ||
      device !== slot + '.owner.' + uid || remote.key !== slot ||
      !Number.isSafeInteger(remote.revision) || remote.revision < 1) return
  const canon = parseEditionProgress(snapshot)
  const rawDevice = localStorage.getItem(device)
  if (!canon?.captain || !canon.book || rawDevice === null) return
  const expected = JSON.stringify(canon)
  if (JSON.stringify(remote.progress) !== expected || JSON.stringify(parseEditionProgress(JSON.parse(rawDevice))) !== expected) return

  const stillVerified = () => stillCurrent() && localStorage.getItem(device) === rawDevice
  const result = { removed: 0, incomplete: false }
  try {
    for (const name of Object.values(SAVE_DATABASES)) {
      if (!stillVerified()) return { ...result, incomplete: true }
      try { result.removed += await removeRankedRows(name, uid, stillVerified) }
      catch { result.incomplete = true }
    }
    if (!stillVerified()) return { ...result, incomplete: true }
    const retiredKeys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
      .filter((key): key is string => key !== null && retiredEditionKey.exec(key)?.[1] === uid)
    for (const key of retiredKeys) {
      localStorage.removeItem(key)
      result.removed += 1
    }
  } catch { result.incomplete = true }
  return result
}
