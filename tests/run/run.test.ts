import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { nfaToDFA } from '@/core/algorithms/subset'
import { buildNFA } from '@/core/algorithms/thompson'
import { parse } from '@/core/regex/parser'
import { runString } from '@/run/run'
import { allStrings, matches, regexArb } from '../utils'

describe('running a string', () => {
  it('ends the way the regex says, on the NFA and on the DFA', () => {
    const texts = allStrings(['a', 'b'], 5)
    fc.assert(fc.property(regexArb(), ast => {
      const nfa = buildNFA(ast)
      const dfa = nfaToDFA(nfa, new Set(['a', 'b']))
      for (const text of texts) {
        expect(runString(nfa, text).accepted, text).toBe(matches(ast, text))
        expect(runString(dfa, text).accepted, text).toBe(matches(ast, text))
      }
    }), { numRuns: 150 })
  })

  it('is in one place at a time on a DFA, and says which move it took', () => {
    const dfa = nfaToDFA(buildNFA(parse('(a + b)*abb')))
    const { moments } = runString(dfa, 'babb')
    expect(moments).toHaveLength(5)
    expect(moments[0]).toEqual({ here: [dfa.startState], used: [] })
    for (const [i, letter] of [...'babb'].entries()) {
      const { here, used } = moments[i + 1]!
      expect(here).toHaveLength(1)
      expect(used.map(t => dfa.transitions[t])).toEqual([{ from: moments[i]!.here[0], symbol: letter, to: here[0] }])
    }
  })

  it('has nowhere to go after a letter the machine does not know', () => {
    const { moments, accepted } = runString(buildNFA(parse('a*')), 'ab')
    expect(moments.at(-1)).toEqual({ here: [], used: [] })
    expect(accepted).toBe(false)
  })
})
