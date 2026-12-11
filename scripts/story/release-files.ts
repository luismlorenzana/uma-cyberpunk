import { randomUUID } from 'node:crypto'
import { closeSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

export function writeAtomic(path: string, bytes: Buffer): void {
  mkdirSync(dirname(path), { recursive: true })
  const temporary = `${path}.${randomUUID()}.tmp`
  try {
    writeFileSync(temporary, bytes, { flag: 'wx' })
    renameSync(temporary, path)
  } finally {
    rmSync(temporary, { force: true })
  }
}

export function writeRelease(path: string, bytes: Buffer): void {
  mkdirSync(dirname(path), { recursive: true })
  let fd: number
  try { fd = openSync(path, 'wx') } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    if (!readFileSync(path).equals(bytes)) throw new Error(`${path}: a different release already exists`)
    return
  }
  try {
    try { writeFileSync(fd, bytes) } finally { closeSync(fd) }
  } catch (error) {
    rmSync(path, { force: true })
    throw error
  }
}
