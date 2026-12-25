import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { nfaToDFA } from '@/core/algorithms/subset'
import { buildNFA } from '@/core/algorithms/thompson'
import { parse } from '@/core/regex/parser'
import { shortest } from '@/run/shortest'
import { allStrings, matches, regexArb } from '../utils'

const AB = new Set(['a', 'b'])

describe('the first strings a machine accepts and rejects', () => {
  it('are the ones a list of every string gives', () => {
    const texts = allStrings(['a', 'b'], 6)
    fc.assert(fc.property(regexArb(), fc.boolean(), (ast, accepted) => {
      const dfa = nfaToDFA(buildNFA(ast), AB)
      const expected = texts.filter(t => matches(ast, t) === accepted).slice(0, 6)
      expect(shortest(dfa, accepted, 6, 6)).toEqual(expected)
    }), { numRuns: 300 })
  })

  it('stop when there are no more', () => {
    const dfa = nfaToDFA(buildNFA(parse('ab + b')), AB)
    expect(shortest(dfa, true, 6)).toEqual(['b', 'ab'])
  })
})
