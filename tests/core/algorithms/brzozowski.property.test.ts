import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { brzozowskiDFA } from '@/core/algorithms/brzozowski'
import { simulateDFA } from '@/core/algorithms/simulate'
import { allStrings, matches, regexArb } from '../../utils'

describe('brzozowskiDFA language properties', () => {
  it('finishes, and agrees with a brute-force matcher on every string up to length 6', () => {
    const words = allStrings('ab', 6)
    fc.assert(
      fc.property(regexArb(), (ast) => {
        const { dfa } = brzozowskiDFA(ast, new Set('ab'))
        for (const word of words) expect(simulateDFA(dfa, word).accepted).toBe(matches(ast, word))
      }),
      { seed: 1953, numRuns: 200 }
    )
  })
})
