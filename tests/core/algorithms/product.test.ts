import { describe, it, expect } from 'vitest'
import { parse } from '@/core/regex/parser'
import { buildNFA } from '@/core/algorithms/thompson'
import { nfaToDFA } from '@/core/algorithms/subset'
import { simulateDFA } from '@/core/algorithms/simulate'
import { productDFA } from '@/core/algorithms/product'
import { validateDFA } from '@/core/automata/dfa'
import { DFA, TooLargeError } from '@/core/automata/types'
import { allStrings } from '../../utils'

const build = (regex: string) => nfaToDFA(buildNFA(parse(regex)))
const accepts = (dfa: DFA) => allStrings('ab', 3).filter(word => simulateDFA(dfa, word).accepted)

// m states in a ring over the letter a. Two rings turn together, so the pairs that can be
// reached are as many as the least common multiple of their sizes.
function ring(prefix: string, m: number, accept: string[] = []): DFA {
  return {
    states: Array.from({ length: m }, (_, i) => ({ id: `${prefix}${i}` })),
    transitions: Array.from({ length: m }, (_, i) => ({ from: `${prefix}${i}`, to: `${prefix}${(i + 1) % m}`, symbol: 'a' })),
    startState: `${prefix}0`,
    acceptStates: accept,
    alphabet: new Set('a'),
  }
}

describe('productDFA', () => {
  it('needs one of the two for a union and both for an intersection', () => {
    const hasA = build('(a+b)*a(a+b)*')
    const hasB = build('(a+b)*b(a+b)*')
    expect(accepts(productDFA(hasA, hasB, 'union').dfa)).toEqual(allStrings('ab', 3).slice(1))
    expect(accepts(productDFA(hasA, hasB, 'intersection').dfa)).toEqual(['ab', 'ba', 'aab', 'aba', 'abb', 'baa', 'bab', 'bba'])
  })

  it('gives each side the letters that only the other one uses', () => {
    const union = productDFA(build('aa*'), build('bb*'), 'union').dfa
    expect(union.alphabet).toEqual(new Set('ab'))
    validateDFA(union)
    expect(union.transitions).toHaveLength(union.states.length * 2)
    expect(accepts(union)).toEqual(['a', 'b', 'aa', 'bb', 'aaa', 'bbb'])
    expect(accepts(productDFA(build('aa*'), build('bb*'), 'intersection').dfa)).toEqual([])
  })

  it('has only the pairs that can be reached', () => {
    const { dfa } = productDFA(ring('p', 2, ['p0']), ring('q', 2, ['q0']), 'intersection')
    expect(dfa.states).toEqual([{ id: '(p0,q0)' }, { id: '(p1,q1)' }])
    expect(dfa.acceptStates).toEqual(['(p0,q0)'])
  })

  it('adds one pair per step, outwards from the start pair', () => {
    const { dfa, steps } = productDFA(ring('p', 2), ring('q', 3), 'union')
    expect(steps.map(s => s.added && s.added.a + s.added.b)).toEqual([null, 'p1q1', 'p0q2', 'p1q0', 'p0q1', 'p1q2'])
    expect(steps.map(s => s.states.length)).toEqual([1, 2, 3, 4, 5, 6])
    expect(steps[5].states).toEqual(dfa.states.map(s => s.id))
  })

  it('leaves its inputs alone', () => {
    const inputs = [build('ab'), build('b*')]
    const before = structuredClone(inputs)
    productDFA(inputs[0], inputs[1], 'intersection')
    expect(inputs).toEqual(before)
  })

  it('refuses more pairs than the page can draw', () => {
    expect(() => productDFA(ring('p', 17), ring('q', 16), 'intersection')).toThrow(TooLargeError)
  })
})
