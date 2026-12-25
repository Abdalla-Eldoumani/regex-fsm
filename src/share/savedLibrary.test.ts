import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { listSaved, saveCurrent, loadSaved, deleteSaved, SAVED_STORAGE_KEY } from './savedLibrary'
import { SHARE_VERSION, type AutomatonShareDoc, type RegexShareDoc, type ShareState } from './shareCodec'

const automaton: AutomatonShareDoc = {
  v: SHARE_VERSION,
  kind: 'automaton',
  states: [{ id: 'q0', label: 'start' }, { id: 'q1' }],
  alphabet: ['a'],
  transitions: [{ from: 'q0', to: 'q1', symbol: 'a' }, { from: 'q1', to: 'q0', symbol: null }],
  start: 'q0',
  accept: ['q1'],
}

const regex: RegexShareDoc = {
  v: SHARE_VERSION,
  kind: 'regex',
  src: '(a + b)*abb',
  alphabet: ['a', 'b'],
  options: { constructionMethod: 'thompson', shouldMinimize: true, useLetterNames: false, testString: 'aabb' },
}

function save(name: string, state: ShareState) {
  const result = saveCurrent(name, state)
  if (!result.ok) throw new Error(result.reason)
  return result.entry
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('the saved machines', () => {
  it('come back the same, the newest first', () => {
    const first = save('first', automaton)
    const second = save('second', regex)
    expect(listSaved()).toEqual([second, first])
    expect(listSaved().map((e) => e.name)).toEqual(['second', 'first'])
    expect(loadSaved(first.id)).toEqual(automaton)
    expect(loadSaved(second.id)).toEqual(regex)
  })

  it('go one at a time', () => {
    const keep = save('keep', automaton)
    const drop = save('drop', regex)
    deleteSaved('ghost')
    expect(listSaved()).toEqual([drop, keep])
    deleteSaved(drop.id)
    expect(listSaved()).toEqual([keep])
    expect(loadSaved(drop.id)).toBeNull()
  })

  it.each([
    [{ name: 'QuotaExceededError' }, 'quota'],
    [{ code: 22 }, 'quota'],
    [{ code: 1014 }, 'quota'],
    [{ name: 'SecurityError' }, 'unknown'],
  ])('stay as they were when a write fails with %j', (error, reason) => {
    const before = save('before', automaton)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw Object.assign(new Error('no'), error)
    })
    expect(saveCurrent('lost', regex)).toEqual({ ok: false, reason })
    expect(() => deleteSaved(before.id)).not.toThrow()
    expect(listSaved()).toEqual([before])
  })

  it.each([
    ['nothing stored', null],
    ['text that is not JSON', 'not json {{{'],
    ['another version', JSON.stringify({ version: 999, entries: [] })],
    ['another shape', JSON.stringify({ totally: 'wrong' })],
  ])('are an empty list with %s', (_name, stored) => {
    if (stored !== null) localStorage.setItem(SAVED_STORAGE_KEY, stored)
    expect(listSaved()).toEqual([])
    expect(loadSaved('any')).toBeNull()
  })

  it('lose only the entry that somebody broke', () => {
    const good = save('good', regex)
    const bad = save('bad', automaton)
    const store = JSON.parse(localStorage.getItem(SAVED_STORAGE_KEY)!)
    store.entries.find((e: { id: string }) => e.id === bad.id).payload = 'changed by hand'
    store.entries.push({ id: 7 })
    localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(store))

    expect(listSaved().map((e) => e.name)).toEqual(['bad', 'good'])
    expect(loadSaved(bad.id)).toBeNull()
    expect(loadSaved(good.id)).toEqual(regex)
  })
})
