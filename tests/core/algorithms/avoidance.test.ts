import { describe, it, expect } from 'vitest'
import {
  buildAvoidanceDFA,
  buildNotStartsWithDFA,
  buildNotEndsWithDFA,
} from '@/core/algorithms/avoidance'
import { nfaToRegex } from '@/core/algorithms/gnfa'
import { simulateDFA } from '@/core/algorithms/simulate'
import { validateDFA } from '@/core/automata/dfa'
import { allStrings, matches } from '../../utils'

describe.each([
  ['contain', buildAvoidanceDFA, (word: string, pattern: string) => word.includes(pattern)],
  ['start with', buildNotStartsWithDFA, (word: string, pattern: string) => word.startsWith(pattern)],
  ['end with', buildNotEndsWithDFA, (word: string, pattern: string) => word.endsWith(pattern)],
])("strings that don't %s a pattern", (_name, build, has) => {
  it.each(['ab', 'abc', '01'])('are right for every pattern up to 4 letters over %s', letters => {
    const words = allStrings(letters, 5)
    for (const pattern of allStrings(letters, 4)) {
      const { dfa } = build(pattern, new Set(letters))
      validateDFA(dfa)
      expect(dfa.transitions).toHaveLength(dfa.states.length * letters.length)
      const wrong = words.filter(word => simulateDFA(dfa, word).accepted === has(word, pattern))
      expect(wrong, `pattern "${pattern}"`).toEqual([])
    }
  })

  it.each([['ab', 4], ['abc', 3], ['01', 4]] as const)('have the right regex over %s too', (letters, longest) => {
    const words = allStrings(letters, 5)
    for (const pattern of allStrings(letters, longest)) {
      const { regex } = nfaToRegex(build(pattern, new Set(letters)).dfa)
      const wrong = words.filter(word => matches(regex, word) === has(word, pattern))
      expect(wrong, `pattern "${pattern}"`).toEqual([])
    }
  })
})

describe('the states', () => {
  const ab = new Set('ab')
  const ids = (dfa: ReturnType<typeof buildAvoidanceDFA>['dfa']) => dfa.states.map(s => s.id)

  it('count the letters matched, and ∅ is where the pattern has turned up', () => {
    const { dfa } = buildAvoidanceDFA('bba', ab)
    expect(ids(dfa)).toEqual(['q0', 'q1', 'q2', '∅'])
    expect(dfa.acceptStates).toEqual(['q0', 'q1', 'q2'])
    // bb and then another b is still two letters matched.
    expect(dfa.transitions).toContainEqual({ from: 'q2', to: 'q2', symbol: 'b' })
  })

  it('go to qA once the start of the string is settled', () => {
    const { dfa } = buildNotStartsWithDFA('ab', ab)
    expect(ids(dfa)).toEqual(['q0', 'q1', '∅', 'qA'])
    expect(dfa.acceptStates).toEqual(['q0', 'q1', 'qA'])
    expect(dfa.transitions).toContainEqual({ from: 'q0', to: 'qA', symbol: 'b' })
  })

  it('leave the last one when the string goes on', () => {
    const { dfa } = buildNotEndsWithDFA('aba', ab)
    expect(ids(dfa)).toEqual(['q0', 'q1', 'q2', 'q3'])
    // aba and then b ends in ab.
    expect(dfa.transitions).toContainEqual({ from: 'q3', to: 'q2', symbol: 'b' })
  })
})
