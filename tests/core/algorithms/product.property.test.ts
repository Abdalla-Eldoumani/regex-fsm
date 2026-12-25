import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { buildNFA } from '@/core/algorithms/thompson'
import { nfaToDFA } from '@/core/algorithms/subset'
import { simulateDFA } from '@/core/algorithms/simulate'
import { productDFA } from '@/core/algorithms/product'
import { allStrings, regexArb } from '../../utils'

const WORDS = allStrings('ab', 7)

describe('productDFA on random expressions', () => {
  it.each([
    ['union', (a: boolean, b: boolean) => a || b],
    ['intersection', (a: boolean, b: boolean) => a && b],
  ] as const)('accepts what the %s should', (mode, expected) => {
    fc.assert(
      fc.property(regexArb(), regexArb(), (left, right) => {
        const a = nfaToDFA(buildNFA(left))
        const b = nfaToDFA(buildNFA(right))
        const { dfa } = productDFA(a, b, mode)
        for (const word of WORDS) {
          expect(simulateDFA(dfa, word).accepted).toBe(expected(simulateDFA(a, word).accepted, simulateDFA(b, word).accepted))
        }
      }),
      { seed: 0xc105, numRuns: 100 }
    )
  })
})
