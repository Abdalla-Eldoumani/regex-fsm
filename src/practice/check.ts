import { TooLargeError } from '@/core/automata/types'
import { gradeChallenge } from '@/core/challenges/grade'
import type { Exercise, StudentInput } from '@/core/challenges/types'

export type Verdict =
  | { is: 'right' }
  // The shortest string the answer gets wrong, and whether it should have been accepted.
  | { is: 'wrong'; word: string; should: boolean }
  // The right strings, from a machine that isn't a DFA.
  | { is: 'not a DFA' }
  // Letters the question doesn't have.
  | { is: 'strangers'; letters: string[] }
  // Nothing to compare yet. `at` is where in a regex it goes wrong.
  | { is: 'unreadable'; why: string; at?: number }

export function check(answer: StudentInput, exercise: Exercise): Verdict {
  try {
    const grade = gradeChallenge(answer, exercise)
    switch (grade.kind) {
      case 'error': return { is: 'unreadable', why: grade.error, at: grade.position }
      case 'outside-alphabet': return { is: 'strangers', letters: grade.symbols }
      case 'not-a-dfa': return { is: 'not a DFA' }
    }
    const { verdict } = grade
    return verdict.equivalent
      ? { is: 'right' }
      : { is: 'wrong', word: verdict.counterexample, should: verdict.acceptedBy === 'reference' }
  } catch (error) {
    if (error instanceof TooLargeError) return { is: 'unreadable', why: 'That takes more states than this page can compare.' }
    throw error
  }
}
