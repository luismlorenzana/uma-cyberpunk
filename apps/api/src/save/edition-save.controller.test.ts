import 'reflect-metadata'
import { mkdtemp, rm, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BadRequestException, ConflictException, GoneException, NotFoundException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { newSave } from '@cyber/domain'
import { expect, it } from 'vitest'
import { EditionSaveController, EditionSaveStore } from './edition-save.controller'
import { FourActSaveController } from './save.controller'
import { saveRepository } from './save.module'
import { retiredSaveWritesDisabled } from './retired-save-policy'

it('keeps edition backups isolated and refuses stale, malformed and different-catalog writes', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'edition-save-'))
  try {
    const config = new ConfigService({ CYBER_EDITION_SAVE_ENABLED: '1', LOCAL_SAVE_FILE: join(folder, 'ranked.json') })
    const store = new EditionSaveStore(config)
    const controller = new EditionSaveController(store, config)
    const hidden = new EditionSaveController(store, new ConfigService())
    expect(() => hidden.load('owner-a')).toThrow(NotFoundException)
    const upload = { revision: 0, key: 'cyber.edition.v1.1.1.authored',
      progress: { version: 1, party: 1, completed: ['ne-home'], flags: [], runs: {} } }
    expect(() => controller.put('owner-a', { ...upload, key: '../relative' })).toThrow(BadRequestException)
    expect(() => controller.put('owner-a', { ...upload, progress: { ...upload.progress, runs: [] } })).toThrow(BadRequestException)
    const writes = await Promise.allSettled([controller.put('owner-a', upload), controller.put('owner-a', upload)])
    expect(writes.filter(row => row.status === 'fulfilled')).toHaveLength(1)
    expect(writes.find(row => row.status === 'rejected')).toMatchObject({ reason: expect.any(ConflictException) })
    expect(await controller.load('owner-a')).toEqual({ ...upload, revision: 1 })
    expect(await controller.load('owner-b')).toMatchObject({ revision: 0, progress: null })
    await expect(controller.put('owner-a', { ...upload, revision: 1, key: 'cyber.edition.v1.1.2.authored' })).rejects.toThrow(ConflictException)
    expect(await new EditionSaveStore(config).load('owner-a')).toEqual({ ...upload, revision: 1 })
    const ranked = new FourActSaveController(saveRepository(config, 'four-act'))
    const rankedFirst = newSave('owner-a', '2026-12-18T10:00:00.000Z')
    const slot = 'cyber.edition.v1.575.1664.authored'
    const recut = { ...upload, key: slot, progress: { ...upload.progress, party: 40, completed: [] } }
    expect(await controller.load('owner-a', slot)).toMatchObject({ revision: 0, progress: null })
    expect(() => controller.put('owner-a', upload, slot)).toThrow(BadRequestException)
    expect(() => controller.put('owner-a', { ...recut, progress: { ...recut.progress, party: 41 } }, slot)).toThrow(BadRequestException)
    const [firstEdition, firstRanked] = await Promise.all([
      controller.put('owner-a', recut, slot), ranked.put('owner-a', { baseRevision: 0, save: rankedFirst }),
    ])
    expect(firstEdition.revision).toBe(1)
    expect(firstRanked.revision).toBe(1)
    expect(await controller.load('owner-a', slot)).toEqual({ ...recut, revision: 1 })
    const carried = { ...recut, revision: 1, progress: { ...recut.progress,
      book: { release: 'fixture-successor', sha256: 'a'.repeat(64) } } }
    const rankedNext = newSave('owner-a', '2026-12-18T11:00:00.000Z')
    const [nextEdition, nextRanked] = await Promise.all([
      controller.put('owner-a', carried, slot), ranked.put('owner-a', { baseRevision: 1, save: rankedNext }),
    ])
    expect(nextEdition.revision).toBe(2)
    expect(nextRanked.revision).toBe(2)
    await expect(controller.put('owner-a', { ...recut, revision: 1 }, slot)).rejects.toThrow(ConflictException)
    expect(await controller.load('owner-a', slot)).toEqual({ ...carried, revision: 2 })
    expect(await ranked.load('owner-a')).toMatchObject({ revision: 2, save: { account: { updatedAt: rankedNext.account.updatedAt } } })
    expect(await controller.load('owner-a')).toEqual({ ...upload, revision: 1 })
    expect(await controller.load('owner-b', slot)).toMatchObject({ revision: 0, progress: null })
    const canonical = 'cyber.edition.canon.v1.575.1664.authored'
    const captain = { name: 'Vale', pronouns: 'she' }
    const fresh = { ...recut, key: canonical, progress: { ...recut.progress, party: 1, captain, book: carried.progress.book } }
    expect(await controller.load('owner-a', canonical)).toMatchObject({ revision: 0, progress: null })
    expect(() => controller.put('owner-a', fresh)).toThrow(BadRequestException)
    expect(() => controller.put('owner-a', fresh, slot)).toThrow(BadRequestException)
    expect(await controller.put('owner-a', fresh, canonical)).toEqual({ ...fresh, revision: 1 })
    expect(() => controller.put('owner-a', { ...fresh, progress: { ...fresh.progress, captain: { name: '', pronouns: 'she' } } }, canonical)).toThrow(BadRequestException)
    expect(await controller.load('owner-a', canonical)).toEqual({ ...fresh, revision: 1 })
    expect(await controller.load('owner-b', canonical)).toMatchObject({ revision: 0, progress: null })
    expect(await controller.load('owner-a', slot)).toEqual({ ...carried, revision: 2 })
    expect(await ranked.load('owner-a')).toMatchObject({ revision: 2 })

    expect(retiredSaveWritesDisabled(config)).toBe(false)
    expect(retiredSaveWritesDisabled(new ConfigService({ PERSISTENCE: 'firestore' }))).toBe(false)
    expect(retiredSaveWritesDisabled(new ConfigService({ CYBER_RETIRED_SAVE_WRITES_DISABLED: '1' }))).toBe(true)
    const readOnly = new ConfigService({ CYBER_EDITION_SAVE_ENABLED: '1', PERSISTENCE: 'firestore' })
    const sealedEdition = new EditionSaveController(store, readOnly)
    const sealedRanked = new FourActSaveController(saveRepository(config, 'four-act'), readOnly)
    expect(() => sealedEdition.put('owner-a', upload)).toThrow(GoneException)
    expect(() => sealedEdition.put('owner-a', { ...carried, revision: 2 }, slot)).toThrow(GoneException)
    await expect(sealedRanked.put('owner-a', { baseRevision: 2, save: rankedFirst })).rejects.toThrow(GoneException)
    expect(await sealedEdition.load('owner-a', slot)).toEqual({ ...carried, revision: 2 })
    expect(await sealedRanked.load('owner-a')).toMatchObject({ revision: 2 })
    expect(await sealedEdition.put('owner-a', { ...fresh, revision: 1 }, canonical)).toEqual({ ...fresh, revision: 2 })
  } finally {
    await Promise.all(['.campaign-edition', '.campaign-edition.tmp', '.campaign-four-act', '.campaign-four-act.tmp',
      '.campaign-four-act.rescue.json'].map(suffix => rm(join(folder, 'ranked.json' + suffix), { force: true })))
    await rmdir(folder)
  }
})
