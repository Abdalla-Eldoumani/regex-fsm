const KEY = 'regex-fsm:solved'

export function readSolved(): ReadonlySet<string> {
  try {
    const held: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return new Set(Array.isArray(held) ? held.filter(id => typeof id === 'string') : [])
  } catch {
    return new Set()
  }
}

export function keepSolved(solved: ReadonlySet<string>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([...solved]))
  } catch {
    // The ticks still show until the page is closed.
  }
}
