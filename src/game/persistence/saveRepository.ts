import { createCharacterProfile } from '../profile/profile'
import type { CharacterProfile } from '../profile/profile'
import { createSaveEnvelope, parseSave } from './saveSchema'

/** Minimal async key/value contract so repository logic can be tested without IndexedDB. */
export interface KeyValueStore {
  get(key: string): Promise<unknown>
  put(key: string, value: unknown): Promise<void>
  delete(key: string): Promise<void>
}

export type SaveBackendKind = 'indexedDB' | 'memory'
export type LoadStatus = 'new' | 'loaded' | 'migrated' | 'corrupt'

export interface LoadResult {
  status: LoadStatus
  profile: CharacterProfile
  detail?: string
}

export interface SaveRepository {
  readonly kind: SaveBackendKind
  /** Why the repository fell back to memory, if it did. */
  readonly unavailableReason: string | null
  load(): Promise<LoadResult>
  save(profile: CharacterProfile): Promise<void>
  clear(): Promise<void>
}

export const SAVE_SLOT_KEY = 'slot-1'
export const CORRUPT_BACKUP_KEY = 'slot-1.corrupt-backup'

export function createSaveRepository(
  store: KeyValueStore,
  kind: SaveBackendKind,
  unavailableReason: string | null = null,
): SaveRepository {
  return {
    kind,
    unavailableReason,
    async load() {
      const raw = await store.get(SAVE_SLOT_KEY)
      if (raw === undefined || raw === null) {
        return { status: 'new', profile: createCharacterProfile() }
      }
      const parsed = parseSave(raw)
      if (!parsed.ok) {
        // Preserve the unreadable data for inspection; the primary slot is overwritten on next save.
        await store.put(CORRUPT_BACKUP_KEY, { backedUpAt: new Date().toISOString(), reason: parsed.reason, raw })
        return { status: 'corrupt', profile: createCharacterProfile(), detail: parsed.reason }
      }
      if (parsed.migratedFrom !== null) {
        await store.put(SAVE_SLOT_KEY, createSaveEnvelope(parsed.profile))
        return { status: 'migrated', profile: parsed.profile, detail: `from schema v${parsed.migratedFrom}` }
      }
      return { status: 'loaded', profile: parsed.profile }
    },
    async save(profile) {
      await store.put(SAVE_SLOT_KEY, createSaveEnvelope(profile))
    },
    async clear() {
      await store.delete(SAVE_SLOT_KEY)
    },
  }
}

export function createMemoryStore(initial?: Record<string, unknown>): KeyValueStore & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>(Object.entries(initial ?? {}))
  return {
    data,
    async get(key) {
      const value = data.get(key)
      return value === undefined ? undefined : structuredClone(value)
    },
    async put(key, value) {
      data.set(key, structuredClone(value))
    },
    async delete(key) {
      data.delete(key)
    },
  }
}

const DB_NAME = 'project-eclipse'
const DB_VERSION = 1
const STORE_NAME = 'saves'
const OPEN_TIMEOUT_MS = 3000

export function createIndexedDbStore(database: IDBDatabase): KeyValueStore {
  const run = <T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> =>
    new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode)
      const request = action(transaction.objectStore(STORE_NAME))
      let result: T
      request.onsuccess = () => { result = request.result }
      transaction.oncomplete = () => resolve(result)
      transaction.onerror = () => reject(transaction.error ?? request.error)
      transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB transaction aborted'))
    })

  return {
    get: (key) => run('readonly', (store) => store.get(key)),
    put: async (key, value) => { await run('readwrite', (store) => store.put(value, key)) },
    delete: async (key) => { await run('readwrite', (store) => store.delete(key)) },
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('IndexedDB open timed out')), OPEN_TIMEOUT_MS)
    let request: IDBOpenDBRequest
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION)
    } catch (error) {
      clearTimeout(timer)
      reject(error)
      return
    }
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME)
      }
    }
    request.onsuccess = () => {
      clearTimeout(timer)
      resolve(request.result)
    }
    request.onerror = () => {
      clearTimeout(timer)
      reject(request.error ?? new Error('IndexedDB open failed'))
    }
    request.onblocked = () => {
      clearTimeout(timer)
      reject(new Error('IndexedDB open blocked'))
    }
  })
}

/** Opens the IndexedDB-backed repository, falling back to a non-persistent memory store. */
export async function openSaveRepository(): Promise<SaveRepository> {
  if (typeof indexedDB === 'undefined') {
    return createSaveRepository(createMemoryStore(), 'memory', 'IndexedDB is not available in this browser')
  }
  try {
    const database = await openDatabase()
    return createSaveRepository(createIndexedDbStore(database), 'indexedDB')
  } catch (error) {
    return createSaveRepository(createMemoryStore(), 'memory', (error as Error).message || 'IndexedDB failed to open')
  }
}
