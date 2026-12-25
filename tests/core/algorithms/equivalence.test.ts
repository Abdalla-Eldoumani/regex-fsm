import { describe, it, expect } from 'vitest'
import { parse } from '@/core/regex/parser'
import { buildNFA } from '@/core/algorithms/thompson'
import { nfaToDFA } from '@/core/algorithms/subset'
import { equivalence } from '@/core/algorithms/equivalence'
import { DFA, TooLargeError } from '@/core/automata/types'

const SIGMA = new Set('ab')
const build = (regex: string) => nfaToDFA(buildNFA(parse(regex)), SIGMA)
const compare = (student: string, reference: string) => equivalence(build(student), build(reference), SIGMA)

describe('equivalence', () => {
  it('says yes to the same language in another shape', () => {
    expect(compare('(a + b)*', 'λ + (a + b)(a + b)*')).toEqual({ equivalent: true })
  })

  it.each([
    ['a*', '(a + b)*', 'b', 'reference'],
    ['(a + b)*', 'a*', 'b', 'student'],
    ['aa*', 'a*', '', 'reference'],
    // ba is as short, but ab comes first.
    ['(a + b)(a + b)', 'aa + bb', 'ab', 'student'],
    ['(a + b)*', '(a + b)*ab(a + b)* + b*a*', undefined, undefined],
  ])('compares %s with %s', (student, reference, counterexample, acceptedBy) => {
    expect(compare(student, reference)).toEqual(
      counterexample === undefined ? { equivalent: true } : { equivalent: false, counterexample, acceptedBy }
    )
  })

  it('completes a drawing with missing moves before it compares', () => {
    const onlyA: DFA = {
      states: [{ id: 's0' }, { id: 's1' }],
      transitions: [{ from: 's0', to: 's1', symbol: 'a' }],
      startState: 's0',
      acceptStates: ['s1'],
      alphabet: new Set('a'),
    }
    expect(equivalence(onlyA, build('a'))).toEqual({ equivalent: true })
    expect(equivalence(onlyA, build('a + ab'))).toEqual({ equivalent: false, counterexample: 'ab', acceptedBy: 'reference' })
  })

  it('gives up when there are too many pairs to walk', () => {
    // Two rings of 17 and 16 states that accept nothing. They're equal, so nothing stops
    // the walk before it has seen 272 pairs.
    const ring = (prefix: string, m: number): DFA => ({
      states: Array.from({ length: m }, (_, i) => ({ id: `${prefix}${i}` })),
      transitions: Array.from({ length: m }, (_, i) => ({ from: `${prefix}${i}`, to: `${prefix}${(i + 1) % m}`, symbol: 'a' })),
      startState: `${prefix}0`,
      acceptStates: [],
      alphabet: new Set('a'),
    })
    expect(() => equivalence(ring('p', 17), ring('q', 16))).toThrow(TooLargeError)
  })
})
