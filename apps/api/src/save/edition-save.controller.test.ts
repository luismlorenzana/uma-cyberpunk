import 'reflect-metadata'
import { mkdtemp, readFile, rm, rmdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { expect, it } from 'vitest'
import { EditionSaveController, EditionSaveStore } from './edition-save.controller'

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
    const rankedPath = join(folder, 'ranked.json')
    await writeFile(rankedPath, '{"fixtureRankedRevision":7}')
    const slot = 'cyber.edition.v1.575.1664.authored'
    const recut = { ...upload, key: slot, progress: { ...upload.progress, party: 40, completed: [] } }
    expect(await controller.load('owner-a', slot)).toMatchObject({ revision: 0, progress: null })
    expect(() => controller.put('owner-a', upload, slot)).toThrow(BadRequestException)
    expect(() => controller.put('owner-a', { ...recut, progress: { ...recut.progress, party: 41 } }, slot)).toThrow(BadRequestException)
    expect(await controller.put('owner-a', recut, slot)).toMatchObject({ revision: 1 })
    expect(await controller.load('owner-a', slot)).toEqual({ ...recut, revision: 1 })
    const carried = { ...recut, revision: 1, progress: { ...recut.progress,
      book: { release: 'fixture-successor', sha256: 'a'.repeat(64) } } }
    expect(await controller.put('owner-a', carried, slot)).toMatchObject({ revision: 2 })
    await expect(controller.put('owner-a', { ...recut, revision: 1 }, slot)).rejects.toThrow(ConflictException)
    expect(await controller.load('owner-a', slot)).toEqual({ ...carried, revision: 2 })
    expect(await readFile(rankedPath, 'utf8')).toBe('{"fixtureRankedRevision":7}')
    expect(await controller.load('owner-a')).toEqual({ ...upload, revision: 1 })
    expect(await controller.load('owner-b', slot)).toMatchObject({ revision: 0, progress: null })
  } finally {
    await rm(join(folder, 'ranked.json'), { force: true })
    await Promise.all([rm(join(folder, 'ranked.json.campaign-edition'), { force: true }), rm(join(folder, 'ranked.json.campaign-edition.tmp'), { force: true })])
    await rmdir(folder)
  }
})
