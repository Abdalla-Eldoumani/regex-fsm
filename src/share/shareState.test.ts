import { describe, it, expect } from 'vitest'
import { toShareState, applyShareState, type AppShareFields } from './shareState'
import { decodeShareState, encodeShareState } from './shareCodec'

const fields: AppShareFields = {
  regex: '(a + b)*abb',
  alphabet: 'ab',
  testString: 'aabb',
  constructionMethod: 'thompson',
  shouldMinimize: true,
  useLetterNames: false,
}

describe('the fields of the page', () => {
  it.each<[string, AppShareFields]>([
    ['as they usually are', fields],
    ['with every option the other way', { ...fields, constructionMethod: 'brzozowski', shouldMinimize: false, useLetterNames: true }],
    ['with no alphabet and no test string', { ...fields, alphabet: '', testString: '' }],
  ])('come back from a link %s', (_name, original) => {
    const doc = decodeShareState(encodeShareState(toShareState(original)))
    expect(applyShareState(doc!)).toEqual(original)
  })

  it('split the alphabet into letters, and an empty one into none', () => {
    expect(toShareState({ ...fields, alphabet: '01' }).alphabet).toEqual(['0', '1'])
    expect(toShareState({ ...fields, alphabet: '' }).alphabet).toEqual([])
  })

  it("aren't there for a machine that was drawn", () => {
    expect(
      applyShareState({ v: 1, kind: 'automaton', states: [{ id: 'q0' }], alphabet: [], transitions: [], start: 'q0', accept: [] })
    ).toBeNull()
  })
})
