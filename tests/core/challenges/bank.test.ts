import { describe, it, expect } from 'vitest'
import { parse } from '@/core/regex/parser'
import { CHALLENGES } from '@/core/challenges/bank'
import { allStrings, matches } from '../../utils'

// What each prompt says, written without looking at the reference.
const LANGUAGES: Record<string, (word: string) => boolean> = {
  'dfa-ends-ab': word => word.endsWith('ab'),
  'dfa-even-as': word => [...word].filter(letter => letter === 'a').length % 2 === 0,
  'nfa-contains-aa': word => word.includes('aa'),
  'nfa-starts-a': word => word.startsWith('a'),
  'regex-ends-b': word => word.endsWith('b'),
}

describe('the exercises', () => {
  it('each have a language here, and every type is there', () => {
    expect(CHALLENGES.map(c => c.id)).toEqual(Object.keys(LANGUAGES))
    expect(new Set(CHALLENGES.map(c => c.type))).toEqual(new Set(['dfa', 'nfa', 'regex']))
  })

  it.each(CHALLENGES.map(c => [c.id, c] as const))('%s has a reference that says what the prompt says', (id, exercise) => {
    const reference = parse(exercise.reference)
    const wrong = allStrings(exercise.alphabet, 7).filter(word => matches(reference, word) !== LANGUAGES[id](word))
    expect(wrong).toEqual([])
  })
})
