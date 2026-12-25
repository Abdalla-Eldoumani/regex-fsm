import { Automaton } from '@/core/automata/types'
import { Equivalence } from '@/core/algorithms/equivalence'

export type ChallengeType = 'dfa' | 'nfa' | 'regex'

export interface Exercise {
  id: string
  /** What the student has to hand in. */
  type: ChallengeType
  prompt: string
  alphabet: readonly string[]
  /** An expression for the right language, also when the exercise asks for a machine. */
  reference: string
}

export type StudentInput =
  | { kind: 'automaton'; automaton: Automaton }
  | { kind: 'regex'; src: string }

export type GradeResult =
  | { kind: 'verdict'; verdict: Equivalence }
  /** The strings are right, but the exercise asks for a DFA, and this state has two or
   *  more moves on this letter, or none. For a λ-move the symbol is null. */
  | { kind: 'not-a-dfa'; state: string; symbol: string | null; moves: number }
  /** Letters in the answer that aren't in the exercise's alphabet. */
  | { kind: 'outside-alphabet'; symbols: string[] }
  /** The text isn't an expression. The position is where in the text. */
  | { kind: 'error'; error: string; position: number }
