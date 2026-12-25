import { describe, it, expect, vi } from 'vitest'
import fc from 'fast-check'
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'
import {
  decodeShareState,
  encodeShareState,
  buildShareHash,
  SHARE_VERSION,
  MAX_ENCODED_LENGTH,
  type AutomatonShareDoc,
  type RegexShareDoc,
} from './shareCodec'
import { BOUNDS } from '@/core/automata/types'

// The real functions, with the calls to decompress counted.
vi.mock(import('lz-string'), async (importOriginal) => {
  const real = await importOriginal()
  return {
    ...real,
    compressToEncodedURIComponent: real.compressToEncodedURIComponent,
    decompressFromEncodedURIComponent: vi.fn(real.decompressFromEncodedURIComponent),
  }
})

const LETTERS = ['a', 'b', 'c', '0', '1']

const automatonArb: fc.Arbitrary<AutomatonShareDoc> = fc
  .record({
    ids: fc.uniqueArray(fc.string({ minLength: 1, maxLength: 6 }), { minLength: 1, maxLength: 8 }),
    alphabet: fc.subarray(LETTERS),
  })
  .chain(({ ids, alphabet }) => {
    const id = fc.constantFrom(...ids)
    return fc.record({
      v: fc.constant(SHARE_VERSION),
      kind: fc.constant('automaton' as const),
      states: fc.constant(ids.map((id) => ({ id }))),
      alphabet: fc.constant(alphabet),
      transitions: fc.array(fc.record({ from: id, to: id, symbol: fc.constantFrom(null, ...alphabet) }), { maxLength: 12 }),
      start: id,
      accept: fc.subarray(ids),
    })
  })

const regexArb: fc.Arbitrary<RegexShareDoc> = fc.record({
  v: fc.constant(SHARE_VERSION),
  kind: fc.constant('regex' as const),
  src: fc.string({ maxLength: 64 }),
  alphabet: fc.subarray(LETTERS),
  options: fc.record({
    constructionMethod: fc.constantFrom('thompson' as const, 'asu' as const, 'brzozowski' as const),
    shouldMinimize: fc.boolean(),
    useLetterNames: fc.boolean(),
    testString: fc.string({ maxLength: 32 }),
  }),
})

const automaton: AutomatonShareDoc = {
  v: SHARE_VERSION,
  kind: 'automaton',
  states: [{ id: 'q0', label: 'start' }, { id: 'q1' }],
  alphabet: ['a', 'b'],
  transitions: [
    { from: 'q0', to: 'q0', symbol: 'a' },
    { from: 'q0', to: 'q1', symbol: 'a' },
    { from: 'q0', to: 'q1', symbol: 'b' },
    { from: 'q1', to: 'q0', symbol: null },
  ],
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

const link = (value: unknown) => compressToEncodedURIComponent(JSON.stringify(value))
const many = <T>(count: number, item: (i: number) => T) => Array.from({ length: count }, (_, i) => item(i))

describe('encoding', () => {
  it('gives text that can go in a link as it is', () => {
    const encoded = encodeShareState(automaton)
    expect(encoded).toMatch(/^[A-Za-z0-9+\-$_.!~*'()]+$/)
    expect(buildShareHash(automaton)).toBe(`#s=${encoded}`)
  })

  it('comes back the same', () => {
    expect(decodeShareState(encodeShareState(automaton))).toEqual(automaton)
    expect(decodeShareState(encodeShareState(regex))).toEqual(regex)
    fc.assert(
      fc.property(fc.oneof(automatonArb, regexArb), (doc) => {
        expect(decodeShareState(encodeShareState(doc))).toEqual(doc)
      }),
      { seed: 0x5a1e, numRuns: 2000 }
    )
  })

  it('has room for a machine as large as the page can draw', () => {
    const ids = many(BOUNDS.MAX_DFA_STATES, (i) => `s${i}`)
    const doc: AutomatonShareDoc = {
      ...automaton,
      states: ids.map((id) => ({ id })),
      transitions: ids.flatMap((from, i) => ['a', 'b'].map((symbol, k) => ({ from, to: ids[(i * 7919 + k * 4729 + ((i * i * 31) % 251)) % 256], symbol }))),
      start: 's0',
      accept: ids.filter((_, i) => i % 3 === 0),
    }
    expect(decodeShareState(encodeShareState(doc))).toEqual(doc)
  })
})

describe('decoding what somebody else wrote', () => {
  it('never throws, and gives null or a whole document', () => {
    const check = (raw: string) => {
      const doc = decodeShareState(raw)
      return doc === null || doc.kind === 'regex' || doc.kind === 'automaton'
    }
    const whole = encodeShareState(automaton)
    fc.assert(fc.property(fc.string(), check), { seed: 0x5eed, numRuns: 5000 })
    fc.assert(fc.property(fc.object().map(link), check), { seed: 0x5eed, numRuns: 2000 })
    fc.assert(fc.property(fc.nat(whole.length).map((cut) => whole.slice(0, cut)), check), { seed: 0x5eed, numRuns: 500 })
  })

  it('checks the length before it unpacks anything', () => {
    const unpack = vi.mocked(decompressFromEncodedURIComponent)
    unpack.mockClear()
    expect(decodeShareState('A'.repeat(MAX_ENCODED_LENGTH + 1))).toBeNull()
    expect(unpack).not.toHaveBeenCalled()
    expect(decodeShareState('A'.repeat(MAX_ENCODED_LENGTH))).toBeNull()
    expect(unpack).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['nothing', ''],
    ['text that was never packed', '@@@ not a link @@@'],
    ['a packed empty string', compressToEncodedURIComponent('')],
    ['packed text that is not JSON', compressToEncodedURIComponent('this is not json {{{')],
  ])('gives null for %s', (_name, raw) => {
    expect(decodeShareState(raw)).toBeNull()
  })

  it.each<[string, unknown]>([
    ['a number', 42],
    ['a string', 'a string'],
    ['null', null],
    ['a list', [1, 2, 3]],
    ['another object', { hello: 'world' }],
    ['another version', { ...automaton, v: 999 }],
    ['another kind', { ...automaton, kind: 'mystery' }],
    ['a start that is a number', { ...automaton, start: 123 }],
    ['an alphabet that is one string', { ...automaton, alphabet: 'ab' }],
    ['states that are not a list', { ...automaton, states: 'nope' }],
    ['a state without an id', { ...automaton, states: [...automaton.states, {}] }],
    ['a label that is a number', { ...automaton, states: [{ id: 'q0', label: 1 }, { id: 'q1' }] }],
    ['a letter that is a number', { ...automaton, transitions: [{ from: 'q0', to: 'q1', symbol: 7 }] }],
    ['a start that is not a state', { ...automaton, start: 'ghost' }],
    ['an accept state that is not a state', { ...automaton, accept: ['ghost'] }],
    ['a move from nowhere', { ...automaton, transitions: [{ from: 'ghost', to: 'q1', symbol: 'a' }] }],
    ['a move to nowhere', { ...automaton, transitions: [{ from: 'q0', to: 'ghost', symbol: 'a' }] }],
    ['a letter outside the alphabet', { ...automaton, transitions: [{ from: 'q0', to: 'q1', symbol: 'z' }] }],
    ['too many states', { ...automaton, states: many(BOUNDS.MAX_DFA_STATES + 1, (i) => ({ id: `q${i}` })) }],
    ['too many letters', { ...automaton, alphabet: ['a', 'b', ...many(BOUNDS.MAX_DFA_STATES - 1, (i) => `s${i}`)] }],
    ['too many moves', { ...automaton, transitions: many(BOUNDS.MAX_DFA_STATES * 3 + 1, () => ({ from: 'q0', to: 'q0', symbol: 'a' })) }],
    ['more accept states than states', { ...automaton, accept: ['q0', 'q1', 'q0'] }],
    ['a method nobody has heard of', { ...regex, options: { ...regex.options, constructionMethod: 'earley' } }],
    ['yes in place of true', { ...regex, options: { ...regex.options, shouldMinimize: 'yes' } }],
    ['letter names that are not true or false', { ...regex, options: { ...regex.options, useLetterNames: 1 } }],
    ['no options', { ...regex, options: null }],
    ['too many letters with an expression', { ...regex, alphabet: many(BOUNDS.MAX_DFA_STATES + 1, (i) => `s${i}`) }],
    ['an expression that is too long', { ...regex, src: 'a'.repeat(4097) }],
    ['a test string that is too long', { ...regex, options: { ...regex.options, testString: 'a'.repeat(4097) } }],
  ])('gives null for %s', (_name, value) => {
    expect(decodeShareState(link(value))).toBeNull()
  })

  it('takes the longest expression and test string that are allowed', () => {
    const doc = { ...regex, src: 'a'.repeat(4096), options: { ...regex.options, testString: 'b'.repeat(4096) } }
    expect(decodeShareState(link(doc))).toEqual(doc)
  })

  it('leaves out keys it does not know, __proto__ included', () => {
    const text = JSON.stringify(automaton).replace('{', '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},')
    const doc = decodeShareState(compressToEncodedURIComponent(text))
    expect(doc).toEqual(automaton)
    expect(Object.keys(doc!)).toEqual(Object.keys(automaton))
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined()
  })
})
