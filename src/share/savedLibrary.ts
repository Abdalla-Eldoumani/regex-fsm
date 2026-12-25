import {
  decodeShareState,
  encodeShareState,
  type ShareState,
} from './shareCodec'

// Named machines in localStorage, in the same format as a link and checked the same way when
// they're read back, because a person or another tab can change what's stored.

export const SAVED_STORAGE_KEY = 'regexfsm_saved_automata'

// Goes up when the shape of an entry changes. A store of another version reads as empty.
const SAVED_VERSION = 1

export interface SavedEntry {
  id: string
  name: string
  savedAt: number
  /** The same text a link carries. */
  payload: string
}

interface SavedStore {
  version: number
  /** The newest first. */
  entries: SavedEntry[]
}

export type SaveResult =
  | { ok: true; entry: SavedEntry }
  | { ok: false; reason: 'quota' | 'unknown' }

function readStore(): SavedStore {
  const empty: SavedStore = { version: SAVED_VERSION, entries: [] }
  try {
    const raw = localStorage.getItem(SAVED_STORAGE_KEY)
    if (raw === null) return empty

    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return empty

    const store = parsed as Record<string, unknown>
    if (store.version !== SAVED_VERSION) return empty
    if (!Array.isArray(store.entries)) return empty

    // One broken entry shouldn't take the others with it.
    const entries: SavedEntry[] = []
    for (const e of store.entries) {
      if (typeof e !== 'object' || e === null) continue
      const er = e as Record<string, unknown>
      if (
        typeof er.id === 'string' &&
        typeof er.name === 'string' &&
        typeof er.savedAt === 'number' &&
        typeof er.payload === 'string'
      ) {
        entries.push({ id: er.id, name: er.name, savedAt: er.savedAt, payload: er.payload })
      }
    }
    return { version: SAVED_VERSION, entries }
  } catch {
    // A private window can refuse to read at all.
    return empty
  }
}

// Older browsers only give a code: 22, or 1014 in Firefox.
function isQuotaExceeded(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false
  const e = err as { name?: unknown; code?: unknown }
  return e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014
}

// randomUUID is missing on a page that isn't served over https.
function newId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto
  if (c && typeof c.randomUUID === 'function') return c.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function listSaved(): SavedEntry[] {
  return readStore().entries
}

/** This is somebody's own work, so a write that fails is reported and what was saved stays. */
export function saveCurrent(name: string, state: ShareState): SaveResult {
  const entry: SavedEntry = {
    id: newId(),
    name,
    savedAt: Date.now(),
    payload: encodeShareState(state),
  }

  const next: SavedStore = {
    version: SAVED_VERSION,
    entries: [entry, ...readStore().entries],
  }

  try {
    localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(next))
    return { ok: true, entry }
  } catch (err) {
    return { ok: false, reason: isQuotaExceeded(err) ? 'quota' : 'unknown' }
  }
}

export function loadSaved(id: string): ShareState | null {
  const entry = readStore().entries.find((e) => e.id === id)
  if (!entry) return null
  return decodeShareState(entry.payload)
}

export function deleteSaved(id: string): void {
  const store = readStore()
  const entries = store.entries.filter((e) => e.id !== id)
  if (entries.length === store.entries.length) return
  try {
    localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify({ version: SAVED_VERSION, entries }))
  } catch {
    // The entry is still in the list, so it can be deleted again.
  }
}
