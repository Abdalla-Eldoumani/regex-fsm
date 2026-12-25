import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { buildNFA } from '@/core/algorithms/thompson'
import { nfaToDFA } from '@/core/algorithms/subset'
import { minimizeDFA } from '@/core/algorithms/minimize'
import { simulateDFA } from '@/core/algorithms/simulate'
import { DFA } from '@/core/automata/types'
import { allStrings, matches, regexArb } from '../../utils'

const WORDS = allStrings('ab', 7)

// The strings up to 7 letters that finish the job from this state. Two states of a
// smallest DFA never have the same ones.
const futures = (dfa: DFA, startState: string) =>
  WORDS.map(word => (simulateDFA({ ...dfa, startState }, word).accepted ? '1' : '0')).join('')

describe('minimizeDFA on random expressions', () => {
  it('keeps the language and leaves no two states that do the same', () => {
    fc.assert(
      fc.property(regexArb(), (ast) => {
        const { dfa } = minimizeDFA(nfaToDFA(buildNFA(ast)))
        for (const word of WORDS) expect(simulateDFA(dfa, word).accepted).toBe(matches(ast, word))
        expect(new Set(dfa.states.map(s => futures(dfa, s.id))).size).toBe(dfa.states.length)
      }),
      { seed: 42, numRuns: 100 }
    )
  })
})
