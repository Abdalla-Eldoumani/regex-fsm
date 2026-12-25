import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { parse } from '@/core/regex/parser'
import { RegexNode } from '@/core/regex/ast'
import { buildNFA } from '@/core/algorithms/thompson'
import { nfaToDFA } from '@/core/algorithms/subset'
import { simulateDFA } from '@/core/algorithms/simulate'
import { formatRegex } from '@/notation/format'
import { allStrings, matches, regexArb } from '../../utils'

function dfaAccepts(ast: RegexNode, input: string): boolean {
  return simulateDFA(nfaToDFA(buildNFA(ast)), input).accepted
}

describe('brute-force matcher equivalent to constructed DFA', () => {
  it('a string is accepted by the DFA iff the brute-force matcher accepts it', () => {
    const word = fc.constantFrom(...allStrings('ab', 6))
    fc.assert(
      fc.property(regexArb(), word, (tree, input) => {
        // Through the text, so the parser is on the path too.
        const ast = parse(formatRegex(tree, 'course'))
        expect(dfaAccepts(ast, input)).toBe(matches(tree, input))
      }),
      { seed: 0x5151a, numRuns: 400 }
    )
  })

  it.each(['(a+b)*abb', '(a|b)*abb'])('%s accepts exactly the strings that end in abb', (text) => {
    const ast = parse(text)
    for (const input of allStrings('ab', 7)) {
      expect(dfaAccepts(ast, input)).toBe(input.endsWith('abb'))
    }
  })
})
