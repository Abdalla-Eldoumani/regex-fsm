import { Automaton } from '@/core/automata/types'

export interface FindTheBugExercise {
  id: string
  prompt: string
  alphabet: readonly string[]
  /** An expression for what the machine should accept. */
  reference: string
  broken: Automaton
  hint: string
}

// q2 (after ab) should accept as well: ab on its own doesn't start with abc.
const brokenNotStartsAbc: Automaton = {
  states: [{ id: 'q0' }, { id: 'q1' }, { id: 'q2' }, { id: 'ok' }, { id: 'no' }],
  transitions: [
    { from: 'q0', to: 'q1', symbol: 'a' },
    { from: 'q0', to: 'ok', symbol: 'b' },
    { from: 'q0', to: 'ok', symbol: 'c' },
    { from: 'q1', to: 'q2', symbol: 'b' },
    { from: 'q1', to: 'ok', symbol: 'a' },
    { from: 'q1', to: 'ok', symbol: 'c' },
    { from: 'q2', to: 'no', symbol: 'c' },
    { from: 'q2', to: 'ok', symbol: 'a' },
    { from: 'q2', to: 'ok', symbol: 'b' },
    { from: 'ok', to: 'ok', symbol: 'a' },
    { from: 'ok', to: 'ok', symbol: 'b' },
    { from: 'ok', to: 'ok', symbol: 'c' },
    { from: 'no', to: 'no', symbol: 'a' },
    { from: 'no', to: 'no', symbol: 'b' },
    { from: 'no', to: 'no', symbol: 'c' },
  ],
  startState: 'q0',
  acceptStates: ['q0', 'q1', 'ok'],
  alphabet: new Set(['a', 'b', 'c']),
}

// q1 should stay in q1 on a, because the new a can start an ab just as well.
const brokenEndsAb: Automaton = {
  states: [{ id: 'q0' }, { id: 'q1' }, { id: 'q2' }],
  transitions: [
    { from: 'q0', to: 'q1', symbol: 'a' },
    { from: 'q0', to: 'q0', symbol: 'b' },
    { from: 'q1', to: 'q0', symbol: 'a' },
    { from: 'q1', to: 'q2', symbol: 'b' },
    { from: 'q2', to: 'q1', symbol: 'a' },
    { from: 'q2', to: 'q0', symbol: 'b' },
  ],
  startState: 'q0',
  acceptStates: ['q2'],
  alphabet: new Set(['a', 'b']),
}

export const FIND_THE_BUG: readonly FindTheBugExercise[] = [
  {
    id: 'bug-not-starts-abc',
    prompt: 'This machine should accept every string over Σ = {a, b, c} that does NOT start with abc.',
    alphabet: ['a', 'b', 'c'],
    reference: 'λ + a + ab + (b + c)(a + b + c)* + a(a + c)(a + b + c)* + ab(a + b)(a + b + c)*',
    broken: brokenNotStartsAbc,
    hint: 'What happens to a string that is a proper prefix of abc?',
  },
  {
    id: 'bug-ends-ab',
    prompt: 'This machine should accept exactly the strings over Σ = {a, b} that end in ab.',
    alphabet: ['a', 'b'],
    reference: '(a + b)*ab',
    broken: brokenEndsAb,
    hint: 'After reading a single a, what should happen when the next symbol is another a?',
  },
]
