import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import Dexie from 'dexie'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { freshEdition, parseEditionProgress } from '../edition/progress'
import { SAVE_DATABASES } from './db'
import { removeRetiredDeviceSaves } from './retired-device'

const uid = 'player-a'
const otherUid = 'player-a2'
const slot = 'cyber.edition.canon.v1.1.2.authored'
const device = slot + '.owner.' + uid
const retired = 'cyber.edition.v1.1.2.authored.owner.' + uid
const snapshot = { ...freshEdition(), captain: { name: 'Ione', pronouns: 'she' as const },
  book: { release: 'invented-book', sha256: 'a'.repeat(64) } }
const remote = { key: slot, revision: 3, progress: parseEditionProgress(snapshot) }
const empty = { key: null, revision: 0, progress: null }
const cleanup = { uid, slot, device, snapshot, readBackup: async () => remote, stillCurrent: () => true }
const local = new Map<string, string>()
const open = new Set<Dexie>()

const worker = readFileSync(new URL('../../public/retired-save-clients-v1.js', import.meta.url), 'utf8')
let otherClients: string[]
let lockAvailable: boolean

async function seed(name: string, mainUid = uid) {
  const db = new Dexie(name)
  open.add(db)
  db.version(1).stores({ save: 'id', safety: '++id, uid' })
  db.version(2).stores({ campaign: 'id' })
  await db.table('save').bulkPut([{ id: 'main', uid: mainUid }, { id: 'extra', uid }])
  await db.table('safety').bulkAdd([{ uid }, { uid: otherUid }])
  await db.table('campaign').put({ id: 'retained-release', release: 'invented-book' })
  return db
}

beforeEach(() => {
  local.set(device, JSON.stringify(snapshot))
  local.set(device + '.backup', JSON.stringify({ revision: 3, content: JSON.stringify(snapshot) }))
  local.set(retired, 'old progress')
  otherClients = []
  lockAvailable = true
  vi.stubGlobal('localStorage', {
    get length() { return local.size },
    getItem: (key: string) => local.get(key) ?? null,
    key: (index: number) => Array.from(local.keys())[index] ?? null,
    removeItem: (key: string) => local.delete(key),
  })
  runInNewContext(worker, {
    self: {
      clients: { matchAll: async (options: unknown) => {
        expect(options).toEqual({ type: 'window', includeUncontrolled: true })
        return ['canon', ...otherClients].map(id => ({ id }))
      } },
      addEventListener: (_: string, handler: (event: unknown) => void) => {
        vi.stubGlobal('navigator', {
          locks: { request: async (_key: string, options: unknown, use: (lock: object | null) => Promise<void>) => {
            expect(options).toEqual({ ifAvailable: true })
            await use(lockAvailable ? {} : null)
          } },
          serviceWorker: { controller: { postMessage: (data: string, ports: MessagePort[]) => {
            handler({ data, ports, source: { type: 'window', id: 'canon' }, waitUntil: () => {} })
          } } },
        })
      },
    },
  })
})

afterEach(async () => {
  for (const db of open) {
    db.close()
    await Dexie.delete(db.name)
  }
  open.clear()
  local.clear()
  vi.unstubAllGlobals()
})

it('retires exact progress and recovery after a matching named, pinned online revision', async () => {
  const legacy = await seed(SAVE_DATABASES.legacy)
  const campaign = await seed(SAVE_DATABASES.current, otherUid)
  const fourAct = await seed(SAVE_DATABASES['four-act'])
  const sandbox = await seed('uma-cyberpunk-sandbox')
  const companions = [retired + '.backup', retired + '.recovery', retired + '.before.invented-prior']
  const keep = [
    device + '.recovery', device + '.before.invented-prior',
    'cyber.edition.v1.1.2.authored', 'cyber.edition.v1.1.2.frame.owner.' + uid,
    'cyber.edition.v1.1.2.authored.owner.' + otherUid + '.backup',
    retired + '.before.bad.release', retired + '.authoring',
    'cyber.edition.pointer.' + uid, 'cyber-four-act-release:' + uid, 'firebase:authUser:fixture',
  ]
  for (const key of [...companions, ...keep]) local.set(key, 'fixture')
  const before = Object.fromEntries([...local].filter(([key]) => key.startsWith(slot)))
  await removeRetiredDeviceSaves(cleanup)
  await removeRetiredDeviceSaves(cleanup)
  expect([...local.keys()].sort()).toEqual([device, device + '.backup', ...keep].sort())
  expect(Object.fromEntries([...local].filter(([key]) => key.startsWith(slot)))).toEqual(before)
  expect(await legacy.table('save').get('main')).toBeUndefined()
  expect(await fourAct.table('save').get('main')).toBeUndefined()
  expect(await campaign.table('save').get('main')).toEqual({ id: 'main', uid: otherUid })
  for (const db of [legacy, campaign, fourAct]) {
    expect(await db.table('save').get('extra')).toEqual({ id: 'extra', uid })
    expect(await db.table('safety').toArray()).toEqual([{ id: 2, uid: otherUid }])
    expect(await db.table('campaign').get('retained-release')).toEqual({ id: 'retained-release', release: 'invented-book' })
  }
  expect(await sandbox.table('save').get('main')).toEqual({ id: 'main', uid })
  expect(await Dexie.exists(SAVE_DATABASES.pilot)).toBe(false)
})

it('allows signed revision zero without creating a Captain, device snapshot or backup metadata', async () => {
  local.delete(device)
  local.delete(device + '.backup')
  const legacy = await seed(SAVE_DATABASES.legacy)
  const readBackup = vi.fn(async () => empty)
  await removeRetiredDeviceSaves({ ...cleanup, snapshot: { ...freshEdition(), socialWatch: 0 }, readBackup })
  expect(readBackup).toHaveBeenCalledOnce()
  expect(local.size).toBe(0)
  expect(await legacy.table('save').get('main')).toBeUndefined()
  expect(await legacy.table('safety').toArray()).toEqual([{ id: 2, uid: otherUid }])
})

it('keeps retired data when the current account, checkpoint, revision or read fails verification', async () => {
  const legacy = await seed(SAVE_DATABASES.legacy)
  for (const change of [
    { readBackup: async () => empty },
    { readBackup: async () => ({ ...remote, key: 'cyber.edition.v1.1.2.authored' }) },
    { readBackup: async () => ({ ...remote, revision: 4 }) },
    { readBackup: async () => ({ ...remote, progress: parseEditionProgress({ ...snapshot, flags: ['new-progress'] }) }) },
    { uid: otherUid },
    { stillCurrent: () => false },
  ]) await removeRetiredDeviceSaves({ ...cleanup, ...change })
  await expect(removeRetiredDeviceSaves({ ...cleanup, readBackup: async () => { throw new Error('Offline') } })).rejects.toThrow('Offline')
  await removeRetiredDeviceSaves({ ...cleanup, readBackup: async () => {
    local.set(device + '.backup', JSON.stringify({ revision: 4, content: JSON.stringify(snapshot) }))
    return remote
  } })
  expect(local.get(retired)).toBe('old progress')
  expect(await legacy.table('save').get('main')).toEqual({ id: 'main', uid })
  expect(await legacy.table('safety').count()).toBe(2)
})

it('defers for a lease, old worker or open stale tab and retries on the next attempt', async () => {
  const legacy = await seed(SAVE_DATABASES.legacy)
  const readBackup = vi.fn(async () => remote)
  const input = { ...cleanup, readBackup }
  lockAvailable = false
  await removeRetiredDeviceSaves(input)
  const active = navigator.serviceWorker.controller
  Object.assign(navigator.serviceWorker, { controller: null })
  lockAvailable = true
  await removeRetiredDeviceSaves(input)
  Object.assign(navigator.serviceWorker, { controller: active })
  otherClients = ['legacy-unchanged-client']
  await removeRetiredDeviceSaves(input)
  expect(readBackup).not.toHaveBeenCalled()

  otherClients = []
  await removeRetiredDeviceSaves({ ...input, readBackup: async () => {
    otherClients = ['legacy-tab-opened-during-cloud-read']
    return remote
  } })
  expect(await legacy.table('save').get('main')).toEqual({ id: 'main', uid })
  expect(local.get(retired)).toBe('old progress')
  otherClients = []
  await removeRetiredDeviceSaves(input)
  expect(readBackup).toHaveBeenCalledOnce()
  expect(await legacy.table('save').get('main')).toBeUndefined()
  expect(local.has(retired)).toBe(false)
})
