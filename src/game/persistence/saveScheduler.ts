import type { RosterState } from '../profile/profile'
import type { SaveRepository } from './saveRepository'

export type SaveReason =
  | 'levelUp'
  | 'pickup'
  | 'equipment'
  | 'discard'
  | 'checkpoint'
  | 'runEnd'
  | 'settings'
  | 'classSwitch'
  | 'newCharacter'
  | 'migration'
  | 'manual'

export interface SaveStats {
  writes: number
  failures: number
  pending: boolean
  lastReason: SaveReason | null
  lastSavedAt: string | null
  lastError: string | null
}

export interface SaveScheduler {
  /** Coalesces requests; a write happens at most once per delay window. Never call per frame. */
  request(reason: SaveReason): void
  cancelPending(): void
  flush(): Promise<void>
  getStats(): Readonly<SaveStats>
  dispose(): void
}

export function createSaveScheduler(
  repository: SaveRepository,
  getRoster: () => RosterState,
  onStatus: (stats: Readonly<SaveStats>) => void = () => {},
  delayMs = 600,
): SaveScheduler {
  const stats: SaveStats = {
    writes: 0,
    failures: 0,
    pending: false,
    lastReason: null,
    lastSavedAt: null,
    lastError: null,
  }
  let timer: ReturnType<typeof setTimeout> | null = null
  let pendingReason: SaveReason | null = null
  let chain: Promise<void> = Promise.resolve()
  let disposed = false

  const write = (): Promise<void> => {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
    if (pendingReason === null) return chain
    const reason = pendingReason
    pendingReason = null
    chain = chain.then(async () => {
      try {
        await repository.save(getRoster())
        stats.writes += 1
        stats.lastReason = reason
        stats.lastSavedAt = new Date().toISOString()
        stats.lastError = null
      } catch (error) {
        stats.failures += 1
        stats.lastError = (error as Error).message || String(error)
      } finally {
        stats.pending = pendingReason !== null
        onStatus(stats)
      }
    })
    return chain
  }

  const flushOnHide = (): void => {
    if (document.visibilityState === 'hidden') void write()
  }
  const flushOnPageHide = (): void => { void write() }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', flushOnHide)
    window.addEventListener('pagehide', flushOnPageHide)
  }

  return {
    request(reason) {
      if (disposed) return
      pendingReason = reason
      stats.pending = true
      if (timer === null) timer = setTimeout(() => { void write() }, delayMs)
    },
    cancelPending() {
      if (timer !== null) {
        clearTimeout(timer)
        timer = null
      }
      pendingReason = null
      stats.pending = false
    },
    flush: write,
    getStats: () => stats,
    dispose() {
      if (disposed) return
      void write()
      disposed = true
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', flushOnHide)
        window.removeEventListener('pagehide', flushOnPageHide)
      }
    },
  }
}
