import { describe, expect, it } from 'vitest'
import { KINDS, problem } from '@/build/sentences'
import { allStrings, matches } from '../utils'

const count = (text: string, letter: string) => text.split(letter).length - 1

// The sentence said again with JavaScript's own string methods.
const MEANS: Record<string, (text: string, value: string) => boolean> = {
  contain: (t, v) => t.includes(v),
  start: (t, v) => t.startsWith(v),
  end: (t, v) => t.endsWith(v),
  'not-contain': (t, v) => !t.includes(v),
  'not-start': (t, v) => !t.startsWith(v),
  'not-end': (t, v) => !t.endsWith(v),
  even: (t, v) => count(t, v) % 2 === 0,
  odd: (t, v) => count(t, v) % 2 === 1,
  multiple: (t, v) => t.length % Number(v) === 0,
  length: (t, v) => t.length === Number(v),
}

const VALUES = {
  word: ['a', 'b', 'ab', 'ba', 'aa', 'aba', 'abb'],
  letter: ['a', 'b'],
  number: ['1', '2', '3', '4'],
}

describe('a sentence becomes a regex that means the same', () => {
  for (const kind of KINDS) {
    for (const letters of [['a', 'b'], ['a', 'b', 'c']]) {
      it(`${kind.text}, over ${letters.join('')}`, () => {
        const texts = allStrings(letters, letters.length === 2 ? 7 : 5)
        for (const value of VALUES[kind.needs]) {
          const regex = kind.regex(letters, value)
          const wrong = texts.filter(t => matches(regex, t) !== MEANS[kind.id]!(t, value))
          expect(wrong, value).toEqual([])
        }
      })
    }
  }

  it('counts letters over an alphabet of one', () => {
    for (const id of ['even', 'odd']) {
      const regex = KINDS.find(k => k.id === id)!.regex(['a'], 'a')
      for (const text of allStrings(['a'], 7)) expect(matches(regex, text), `${id} ${text}`).toBe(MEANS[id]!(text, 'a'))
    }
  })
})

describe('a sentence that can’t be written says why', () => {
  const kind = (id: string) => KINDS.find(k => k.id === id)!

  it.each([
    ['contain', [], 'a', 'Give the alphabet at least one letter.'],
    ['contain', ['a', 'b'], '', 'Type the string it’s about.'],
    ['contain', ['a', 'b'], 'abc', 'c isn’t in the alphabet.'],
    ['even', ['a', 'b'], '', 'Pick a letter.'],
    ['even', ['a', 'b'], 'ab', 'Pick one letter.'],
    ['length', ['a', 'b'], '0', 'Pick a number from 1 to 9.'],
    ['length', ['a', 'b'], '12', 'Pick a number from 1 to 9.'],
  ])('%s %j %j', (id, letters, value, says) => {
    expect(problem(kind(id), letters, value)).toBe(says)
  })

  it('has nothing to say about a good one', () => {
    expect(problem(kind('end'), ['a', 'b'], 'abb')).toBeNull()
  })
})
