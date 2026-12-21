import { useEffect, useRef, useState, type RefObject } from 'react'
import { ApiError, request } from '../api/client'
import { onAppForeground } from '../app/foreground'
import { freshEdition, parseEditionProgress, type EditionProgress } from './progress'

export interface EditionBackup {
  revision: number
  key: string | null
  progress: EditionProgress | null
}

interface LastSync { revision: number; content: string }
const editionSavePath = '/api/campaign/edition/save'
const content = (progress: EditionProgress) => JSON.stringify(progress)

function backup(value: EditionBackup): EditionBackup {
  const progress = parseEditionProgress(value?.progress)
  if (!Number.isSafeInteger(value?.revision) || value.revision < 0 ||
      (value.revision === 0 ? value.key !== null || value.progress !== null : typeof value.key !== 'string' || !progress)) {
    throw new Error('Edition backup is unreadable.')
  }
  return { ...value, progress }
}

export function useEditionSync({ enabled, slot, scoped, device, current, progress, replace, retireOwner }: {
  enabled: boolean
  slot: string
  scoped: boolean
  device: string
  current: RefObject<EditionProgress>
  progress: EditionProgress
  replace: (value: EditionProgress) => void
  retireOwner?: string
}) {
  const [conflict, setConflict] = useState<EditionBackup>()
  const [error, setError] = useState('')
  const [ready, setReady] = useState(!enabled)
  const methods = useRef({ replace })
  methods.current = { replace }
  const saving = useRef(false)
  const conflictRef = useRef<EditionBackup | undefined>(undefined)
  const queue = useRef<() => void>(() => {})
  const meta = device + '.backup'
  const path = scoped ? `${editionSavePath}?slot=${encodeURIComponent(slot)}` : editionSavePath
  const readMeta = (): LastSync | null => {
    try { return JSON.parse(localStorage.getItem(meta) ?? 'null') as LastSync | null } catch { return null }
  }
  const recordMeta = (revision: number, snapshot: EditionProgress) =>
    localStorage.setItem(meta, JSON.stringify({ revision, content: content(snapshot) } satisfies LastSync))

  async function sync() {
    if (!enabled || conflictRef.current || saving.current) return
    saving.current = true
    setReady(false)
    let reconciled = false
    try {
      const remote = backup(await request<EditionBackup>(path, { cache: 'no-store' }))
      const local = current.current
      const last = readMeta()
      const baseline = { ...freshEdition(), socialWatch: 0 }
      const dirty = last ? content(local) !== last.content : Object.entries(local).some(([field, value]) =>
        value !== undefined && JSON.stringify(value) !== JSON.stringify(baseline[field as keyof EditionProgress]))
      if (remote.progress) {
        const matches = remote.key === slot && content(remote.progress) === content(local)
        if (matches) {
          recordMeta(remote.revision, local)
          setError('')
          reconciled = true
          return
        }
        if (remote.key !== slot || (dirty && (last?.revision ?? 0) !== remote.revision)) {
          conflictRef.current = remote
          setConflict(remote)
          return
        }
        if (!dirty) {
          recordMeta(remote.revision, remote.progress)
          methods.current.replace(remote.progress)
          setError('')
          reconciled = true
          return
        }
      }
      if (dirty) await upload(remote.revision, local)
      setError('')
      reconciled = true
    } catch (failure) { handle(failure) }
    finally { saving.current = false; setReady(reconciled) }
  }

  async function upload(revision: number, uploaded: EditionProgress) {
    const result = backup(await request<EditionBackup>(path, { method: 'PUT', body: JSON.stringify({ revision, key: slot, progress: uploaded }) }))
    recordMeta(result.revision, uploaded)
    if (current.current !== uploaded) queue.current()
  }

  function handle(failure: unknown) {
    if (failure instanceof ApiError && failure.status === 409) {
      const current = (failure.body as { current?: EditionBackup } | null)?.current
      if (current) {
        try {
          const remote = backup(current)
          conflictRef.current = remote
          setConflict(remote)
          return
        } catch { /* Keep both copies when the remote data is unreadable. */ }
      }
    }
    setError('Online backup is unavailable.')
  }

  useEffect(() => {
    if (!enabled) return
    let timer: number | undefined
    const start = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => void sync(), 800)
    }
    queue.current = start
    const stopForeground = onAppForeground(start)
    void sync()
    return () => {
      window.clearTimeout(timer)
      stopForeground()
      queue.current = () => {}
    }
    // State and replacement come from the current save, including during background requests.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, slot, device, scoped])
  useEffect(() => { if (enabled) queue.current() }, [enabled, progress])

  async function resolveConflict(decision: 'phone' | 'backup') {
    const remote = conflictRef.current
    if (!remote?.progress || remote.key !== slot || saving.current) return
    saving.current = true
    try {
      const local = current.current
      localStorage.setItem(device + '.recovery', content(decision === 'phone' ? remote.progress : local))
      if (decision === 'phone') await upload(remote.revision, local)
      else {
        recordMeta(remote.revision, remote.progress)
        methods.current.replace(remote.progress)
      }
      conflictRef.current = undefined
      setConflict(undefined)
      setError('')
      setReady(true)
    } catch (failure) { handle(failure) }
    finally { saving.current = false }
  }

  useEffect(() => {
    if (!enabled || !scoped || !ready || !retireOwner || !navigator.serviceWorker || !navigator.locks) return
    const lifetime = new AbortController()
    const { signal } = lifetime
    let checking = false
    const attempt = () => {
      if (checking || signal.aborted || conflictRef.current || document.visibilityState !== 'visible' || !navigator.onLine) return
      const snapshot = current.current
      checking = true
      void import('../save/retired-device').then(({ removeRetiredDeviceSaves }) =>
        removeRetiredDeviceSaves({
          uid: retireOwner, slot, device, snapshot,
          readBackup: async () => backup(await request<EditionBackup>(path, { method: 'GET', cache: 'no-store', signal })),
          stillCurrent: () => !signal.aborted && !conflictRef.current && current.current === snapshot && document.visibilityState === 'visible',
        }),
      ).catch(() => { /* Storage or read unavailable. A later foreground check can retry. */ })
        .finally(() => { checking = false })
    }
    const stopForeground = onAppForeground(attempt)
    window.addEventListener('focus', attempt)
    navigator.serviceWorker.addEventListener('controllerchange', attempt)
    attempt()
    return () => {
      lifetime.abort()
      stopForeground()
      window.removeEventListener('focus', attempt)
      navigator.serviceWorker.removeEventListener('controllerchange', attempt)
    }
  }, [enabled, scoped, ready, retireOwner, slot, device, path, current])

  return { ready, conflict: !!conflict, sameSlot: conflict?.key === slot, error, resolveConflict, retry: () => void sync(),
    dismissConflict: () => setConflict(undefined) }
}
