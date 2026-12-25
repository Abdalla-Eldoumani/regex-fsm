import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { buildNFA } from '@/core/algorithms/thompson'
import { nfaToDFA } from '@/core/algorithms/subset'
import { equivalence } from '@/core/algorithms/equivalence'
import { allStrings, matches, regexArb } from '../../utils'

const SIGMA = new Set('ab')
const WORDS = allStrings('ab', 7)

describe('equivalence on random expressions', () => {
  it('finds the shortest string only one side accepts, or that there is none', () => {
    let equal = 0
    fc.assert(
      fc.property(regexArb(), regexArb(), (student, reference) => {
        const verdict = equivalence(nfaToDFA(buildNFA(student), SIGMA), nfaToDFA(buildNFA(reference), SIGMA), SIGMA)
        // The strings come shortest first, and in the order of the alphabet.
        const first = WORDS.find(word => matches(student, word) !== matches(reference, word))
        if (first === undefined) equal++
        expect(verdict).toEqual(
          first === undefined
            ? { equivalent: true }
            : { equivalent: false, counterexample: first, acceptedBy: matches(student, first) ? 'student' : 'reference' }
        )
      }),
      { seed: 0xe9, numRuns: 200 }
    )
    expect(equal).toBeGreaterThan(5)
  })
})
