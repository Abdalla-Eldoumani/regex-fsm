import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { buildNFA } from '@/core/algorithms/thompson'
import { nfaToDFA } from '@/core/algorithms/subset'
import { simulateDFA } from '@/core/algorithms/simulate'
import { complementDFA } from '@/core/algorithms/complement'
import { allStrings, regexArb } from '../../utils'

// An expression can leave out letters of Σ, so Σ is passed in.
const SIGMA = new Set('ab')
const WORDS = allStrings('ab', 7)
const RUNS = { seed: 0xc0de, numRuns: 100 }

describe('complementDFA on random expressions', () => {
  it('accepts exactly the strings the DFA rejects', () => {
    fc.assert(
      fc.property(regexArb(), (ast) => {
        const dfa = nfaToDFA(buildNFA(ast))
        const complement = complementDFA(dfa, SIGMA).dfa
        for (const word of WORDS) {
          expect(simulateDFA(complement, word).accepted).toBe(!simulateDFA(dfa, word).accepted)
        }
      }),
      RUNS
    )
  })

  it('gives the language back when it is done twice', () => {
    fc.assert(
      fc.property(regexArb(), (ast) => {
        const dfa = nfaToDFA(buildNFA(ast))
        const twice = complementDFA(complementDFA(dfa, SIGMA).dfa, SIGMA).dfa
        for (const word of WORDS) {
          expect(simulateDFA(twice, word).accepted).toBe(simulateDFA(dfa, word).accepted)
        }
      }),
      RUNS
    )
  })
})
