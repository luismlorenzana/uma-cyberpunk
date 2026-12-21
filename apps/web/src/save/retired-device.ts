import { freshEdition, parseEditionProgress, type EditionProgress } from '../edition/progress'
import type { EditionBackup } from '../edition/sync'
import { SAVE_DATABASES, type SafetyCopy, type SaveRow } from './db'

const canonicalSlot = /^cyber\.edition\.canon\.v1\.\d+\.\d+\.authored$/
const retiredEditionKey = /^cyber\.edition\.v1\.\d+\.\d+\.authored\.owner\.([A-Za-z0-9_-]+)(?:\.(?:backup|recovery|before\.[a-z0-9][a-z0-9-]{0,63}))?$/

function onlyGameClient(): Promise<boolean> {
  const controller = navigator.serviceWorker?.controller
  if (!controller) return Promise.resolve(false)
  return new Promise(resolve => {
    const { port1, port2 } = new MessageChannel()
    const finish = (alone: boolean) => {
      clearTimeout(timeout)
      port1.close()
      resolve(alone && navigator.serviceWorker.controller === controller)
    }
    const timeout = setTimeout(() => finish(false), 2000)
    port1.onmessage = event => finish(event.data === true)
    try { controller.postMessage('cyber-retired-save-client-check-v1', [port2]) }
    catch { finish(false) }
  })
}

async function removeRankedRows(name: string, uid: string, stillCurrent: () => boolean): Promise<boolean> {
  // Dynamic mode opens an existing DB without installing, upgrading, or clearing its schema.
  const { default: Dexie } = await import('dexie')
  const db = new Dexie(name)
  try {
    await db.open()
    if (!await onlyGameClient() || !stillCurrent()) return false
    const saves = db.table<SaveRow, string>('save')
    const safety = db.table<SafetyCopy, number>('safety')
    await db.transaction('rw', saves, safety, async () => {
      const row = await saves.get('main')
      if (!stillCurrent()) throw new Error('Canon save changed')
      if (row?.uid === uid) await saves.delete('main')
      await safety.where('uid').equals(uid).delete()
      if (!stillCurrent()) throw new Error('Canon save changed')
    })
  } catch (error) {
    if (!(error instanceof Error && error.name === Dexie.errnames.NoSuchDatabase)) throw error
  } finally {
    db.close()
  }
  return true
}

export async function removeRetiredDeviceSaves({ uid, slot, device, snapshot, readBackup, stillCurrent }: {
  uid: string
  slot: string
  device: string
  snapshot: EditionProgress
  readBackup: () => Promise<EditionBackup>
  stillCurrent: () => boolean
}): Promise<void> {
  if (!navigator.locks || !stillCurrent() || !/^[A-Za-z0-9_-]{1,128}$/.test(uid) ||
      !canonicalSlot.test(slot) || device !== slot + '.owner.' + uid) return

  await navigator.locks.request('cyber-retired-device-saves', { ifAvailable: true }, async lock => {
    if (!lock || !stillCurrent() || !await onlyGameClient()) return
    const metaKey = device + '.backup'
    const rawDevice = localStorage.getItem(device)
    const rawMeta = localStorage.getItem(metaKey)
    const stillVerified = () => stillCurrent() && localStorage.getItem(device) === rawDevice && localStorage.getItem(metaKey) === rawMeta
    const remote = await readBackup()
    if (!stillVerified() || !Number.isSafeInteger(remote.revision) || remote.revision < 0) return

    const canon = parseEditionProgress(snapshot)
    if (!canon) return
    const expected = JSON.stringify(canon)
    if (rawDevice !== null && JSON.stringify(parseEditionProgress(JSON.parse(rawDevice))) !== expected) return
    if (remote.revision === 0) {
      const blank = parseEditionProgress({ ...freshEdition(), ...(canon.socialWatch === 0 ? { socialWatch: 0 } : {}) })
      if (remote.key !== null || remote.progress !== null || rawMeta !== null || expected !== JSON.stringify(blank)) return
    } else {
      const last = rawMeta === null ? null : JSON.parse(rawMeta)
      if (!canon.captain || !canon.book || rawDevice === null || remote.key !== slot ||
          last?.revision !== remote.revision || last.content !== JSON.stringify(snapshot) ||
          JSON.stringify(remote.progress) !== expected) return
    }

    for (const name of Object.values(SAVE_DATABASES)) {
      if (!stillVerified()) return
      if (!await removeRankedRows(name, uid, stillVerified)) return
    }
    if (!await onlyGameClient() || !stillVerified()) return
    const retiredKeys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
      .filter((key): key is string => key !== null && retiredEditionKey.exec(key)?.[1] === uid)
    for (const key of retiredKeys) localStorage.removeItem(key)
  })
}
