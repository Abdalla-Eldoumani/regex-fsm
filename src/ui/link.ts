import { decodeShareState, type ShareState } from '@/share/shareCodec'

export interface FromLink<T> {
  held: T | null
  broken: boolean
}

// Reads a shared link once, then clears it from the address bar so a reload starts clean.
export function fromLink<T>(read: (state: ShareState) => T | null): FromLink<T> {
  const match = /^#s=(.+)$/.exec(location.hash)
  if (!match) return { held: null, broken: false }
  const state = decodeShareState(match[1])
  const held = state && read(state)
  history.replaceState(null, '', location.pathname + location.search)
  return { held, broken: held === null }
}

// Pasting a link while its page is already open only changes the hash, so the page has to
// be read again.
window.addEventListener('hashchange', () => {
  if (location.hash.startsWith('#s=')) location.reload()
})
