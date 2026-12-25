import { expect, it } from 'vitest'
import fc from 'fast-check'
import { asuDirectDFA } from '@/core/algorithms/asuDirect'
import { simulateDFA } from '@/core/algorithms/simulate'
import { allStrings, matches, regexArb } from '../../utils'

const WORDS = allStrings('ab', 7)

it('accepts what the expression matches', () => {
  fc.assert(
    fc.property(regexArb(), ast => {
      const { dfa } = asuDirectDFA(ast, new Set('ab'))
      for (const word of WORDS) expect(simulateDFA(dfa, word).accepted).toBe(matches(ast, word))
    }),
    { seed: 351, numRuns: 100 }
  )
})
