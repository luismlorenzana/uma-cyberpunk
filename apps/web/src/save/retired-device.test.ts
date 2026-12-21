import 'fake-indexeddb/auto'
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
const captain = { name: 'Ione', pronouns: 'she' } as const
const snapshot = { ...freshEdition(), captain, book: { release: 'invented-book', sha256: 'a'.repeat(64) } }
const remote = { key: slot, revision: 3, progress: parseEditionProgress(snapshot) }
const cleanup = { uid, slot, device, snapshot, remote, stillCurrent: () => true }
const local = new Map<string, string>()
const open = new Set<Dexie>()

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
  local.set(retired, 'old progress')
  vi.stubGlobal('localStorage', {
    get length() { return local.size },
    getItem: (key: string) => local.get(key) ?? null,
    key: (index: number) => Array.from(local.keys())[index] ?? null,
    removeItem: (key: string) => local.delete(key),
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

it('removes exact owned retired progress and recovery, keeping content, auth and other accounts', async () => {
  const legacy = await seed(SAVE_DATABASES.legacy)
  const campaign = await seed(SAVE_DATABASES.current, otherUid)
  const fourAct = await seed(SAVE_DATABASES['four-act'])
  const sandbox = await seed('uma-cyberpunk-sandbox')
  const companions = [retired + '.backup', retired + '.recovery', retired + '.before.invented-prior']
  const keep = [
    device + '.backup', device + '.recovery', device + '.before.invented-prior',
    'cyber.edition.v1.1.2.authored', 'cyber.edition.v1.1.2.frame.owner.' + uid,
    'cyber.edition.v1.1.2.authored.owner.' + otherUid + '.backup',
    retired + '.before.bad.release', retired + '.authoring',
    'cyber.edition.pointer.' + uid, 'cyber-four-act-release:' + uid, 'firebase:authUser:fixture',
  ]
  for (const key of [...companions, ...keep]) local.set(key, 'fixture')
  expect(await removeRetiredDeviceSaves(cleanup)).toEqual({ removed: 9, incomplete: false })
  expect([...local.keys()].sort()).toEqual([device, ...keep].sort())
  expect(local.get(device)).toBe(JSON.stringify(snapshot))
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
  expect(await removeRetiredDeviceSaves(cleanup)).toEqual({ removed: 0, incomplete: false })
})

it('requires a matching named, pinned Canon save both on this device and online', async () => {
  const legacy = await seed(SAVE_DATABASES.legacy)
  for (const change of [
    { remote: { key: null, revision: 0, progress: null } },
    { remote: { ...remote, key: 'cyber.edition.v1.1.2.authored' } },
    { remote: { ...remote, progress: parseEditionProgress({ ...snapshot, flags: ['new-progress'] }) } },
    { uid: otherUid },
    { stillCurrent: () => false },
  ]) expect(await removeRetiredDeviceSaves({ ...cleanup, ...change })).toBeUndefined()
  const unnamed = freshEdition()
  local.set(device, JSON.stringify(unnamed))
  expect(await removeRetiredDeviceSaves({ ...cleanup, snapshot: unnamed, remote: { ...remote, progress: unnamed } })).toBeUndefined()
  expect(await removeRetiredDeviceSaves(cleanup)).toBeUndefined()
  expect(local.get(retired)).toBe('old progress')
  expect(await legacy.table('save').get('main')).toEqual({ id: 'main', uid })
  expect(await legacy.table('safety').count()).toBe(2)
})

it('rolls back the current database if the active Canon save changes before commit', async () => {
  const legacy = await seed(SAVE_DATABASES.legacy)
  const stillCurrent = vi.fn(() => false)
    .mockReturnValueOnce(true) // Initial backup proof.
    .mockReturnValueOnce(true) // Before opening the database.
    .mockReturnValueOnce(true) // Before deleting its rows.
  expect(await removeRetiredDeviceSaves({ ...cleanup, stillCurrent })).toEqual({ removed: 0, incomplete: true })
  expect(await legacy.table('save').get('main')).toEqual({ id: 'main', uid })
  expect(await legacy.table('safety').count()).toBe(2)
  expect(local.get(retired)).toBe('old progress')
})
