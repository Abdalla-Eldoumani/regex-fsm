import { describe, it, expect } from 'vitest'
import { anbn, ww, palindromes, NONREGULAR_LANGUAGES } from '@/core/pumping/nonRegularLanguages'
import { allStrings } from '../../utils'

describe('the languages', () => {
  it('hold exactly the strings of their definitions', () => {
    expect(allStrings('ab', 8).filter(anbn.member)).toEqual(['', 'ab', 'aabb', 'aaabbb', 'aaaabbbb'])
    expect(allStrings('ab', 8).filter(ww.member)).toEqual(allStrings('ab', 4).map(u => u + u))
    expect(allStrings('ab', 3).filter(palindromes.member)).toEqual(['', 'a', 'b', 'aa', 'bb', 'aaa', 'aba', 'bab', 'bbb'])
  })

  it('have a witness of at least p letters for every p', () => {
    for (const lang of NONREGULAR_LANGUAGES) {
      for (let p = 1; p <= 50; p++) {
        const w = lang.witness(p)
        expect(w.length).toBeGreaterThanOrEqual(p)
        expect(lang.member(w)).toBe(true)
      }
    }
  })

  it('have different ids', () => {
    expect(new Set(NONREGULAR_LANGUAGES.map(lang => lang.id)).size).toBe(NONREGULAR_LANGUAGES.length)
  })
})
