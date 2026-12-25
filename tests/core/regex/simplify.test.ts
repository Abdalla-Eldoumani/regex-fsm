import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { parse } from '@/core/regex/parser'
import { simplify } from '@/core/regex/simplify'
import { formatRegex } from '@/notation/format'
import { allStrings, matches, regexArb } from '../../utils'

describe('simplify', () => {
  it.each([
    ['∅ + a', 'a'],
    ['a + ∅', 'a'],
    ['∅ + ∅', '∅'],
    ['∅a', '∅'],
    ['a∅', '∅'],
    ['λa', 'a'],
    ['aλ', 'a'],
    ['∅*', 'λ'],
    ['λ*', 'λ'],
    ['∅?', 'λ'],
    ['(a*)*', 'a*'],
    ['a + a', 'a'],
    ['b + (a + b) + a', 'a + b'],
    ['a(b(ab))', 'abab'],
  ])('turns %s into %s', (from, to) => {
    expect(formatRegex(simplify(parse(from)), 'course')).toBe(to)
  })

  it('never changes the language', () => {
    const words = allStrings('ab', 4)
    fc.assert(
      fc.property(regexArb(), ast => {
        const short = simplify(ast)
        for (const word of words) expect(matches(short, word)).toBe(matches(ast, word))
      }),
      { seed: 11, numRuns: 500 }
    )
  })
})
