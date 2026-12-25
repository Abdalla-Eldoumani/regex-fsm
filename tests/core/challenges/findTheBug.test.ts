import { describe, it, expect } from 'vitest'
import { parse } from '@/core/regex/parser'
import { gradeChallenge } from '@/core/challenges/grade'
import { FIND_THE_BUG } from '@/core/challenges/findTheBug'
import { Automaton } from '@/core/automata/types'
import { allStrings, matches } from '../../utils'

interface Bug {
  language: (word: string) => boolean
  /** The shortest string that shows the bug. */
  shownBy: string
  repair: (broken: Automaton) => Automaton
}

const BUGS: Record<string, Bug> = {
  'bug-not-starts-abc': {
    language: word => !word.startsWith('abc'),
    shownBy: 'ab',
    repair: broken => ({ ...broken, acceptStates: [...broken.acceptStates, 'q2'] }),
  },
  'bug-ends-ab': {
    language: word => word.endsWith('ab'),
    shownBy: 'aab',
    repair: broken => ({
      ...broken,
      transitions: broken.transitions.map(t => (t.from === 'q1' && t.symbol === 'a' ? { ...t, to: 'q1' } : t)),
    }),
  },
}

it('every machine has its bug described here', () => {
  expect(FIND_THE_BUG.map(bug => bug.id)).toEqual(Object.keys(BUGS))
})

describe.each(FIND_THE_BUG.map(bug => [bug.id, bug] as const))('%s', (id, exercise) => {
  const { language, shownBy, repair } = BUGS[id]
  const grade = (automaton: Automaton) => gradeChallenge({ kind: 'automaton', automaton }, { ...exercise, type: 'dfa' })

  it('has a reference that says what the prompt says', () => {
    const reference = parse(exercise.reference)
    expect(allStrings(exercise.alphabet, 6).filter(word => matches(reference, word) !== language(word))).toEqual([])
  })

  it('is wrong about one shortest string, and one change makes it right', () => {
    expect(grade(exercise.broken)).toEqual({
      kind: 'verdict',
      verdict: { equivalent: false, counterexample: shownBy, acceptedBy: 'reference' },
    })
    expect(grade(repair(exercise.broken))).toEqual({ kind: 'verdict', verdict: { equivalent: true } })
  })
})
