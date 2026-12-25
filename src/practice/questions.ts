import type { Automaton } from '@/core/automata/types'
import { CHALLENGES } from '@/core/challenges/bank'
import { FIND_THE_BUG } from '@/core/challenges/findTheBug'
import type { Exercise } from '@/core/challenges/types'
import type { Asked } from './asked'

export interface Question {
  id: string
  group: string
  // Both have their letters in braces, unless somebody else wrote the question.
  name: string
  text: string
  sent?: boolean
  // What the grader compares an answer with.
  exercise: Exercise
  // A machine with a mistake in it, and a nudge towards it.
  broken?: Automaton
  hint?: string
}

const GROUPS = { dfa: 'Draw a DFA', nfa: 'Draw an NFA', regex: 'Write a regex' }

const WORDS: Record<string, { name: string; text: string; hint?: string }> = {
  'dfa-ends-ab': {
    name: 'ends in {ab}',
    text: 'Draw a DFA that accepts the strings over {a} and {b} that end in {ab}, and no others.',
  },
  'dfa-even-as': {
    name: 'even number of {a}',
    text: 'Draw a DFA that accepts the strings over {a} and {b} with an even number of {a}, and no others.',
  },
  'nfa-contains-aa': {
    name: 'has {aa} in it',
    text: 'Draw an NFA that accepts the strings over {a} and {b} that have {aa} somewhere in them, and no others.',
  },
  'nfa-starts-a': {
    name: 'starts with {a}',
    text: 'Draw an NFA that accepts the strings over {a} and {b} that start with {a}, and no others.',
  },
  'regex-ends-b': {
    name: 'ends in {b}',
    text: 'Write a regex for the strings over {a} and {b} that end in {b}.',
  },
  'bug-not-starts-abc': {
    name: 'doesn’t start with {abc}',
    text: 'This machine should accept every string over {a}, {b} and {c} that doesn’t start with {abc}. One thing in it is wrong. Find it and fix it.',
    hint: 'Run {a} and then {ab} through it by hand. Neither of them starts with {abc}.',
  },
  'bug-ends-ab': {
    name: 'ends in {ab}',
    text: 'This machine should accept the strings over {a} and {b} that end in {ab}, and no others. One thing in it is wrong. Find it and fix it.',
    hint: 'After an {a}, it’s waiting for a {b}. Another {a} could come first.',
  },
}

export const QUESTIONS: readonly Question[] = [
  ...CHALLENGES.map((exercise): Question => ({
    id: exercise.id, group: GROUPS[exercise.type], exercise,
    ...(WORDS[exercise.id] ?? { name: exercise.id, text: exercise.prompt }),
  })),
  ...FIND_THE_BUG.map(({ broken, hint, ...bug }): Question => ({
    id: bug.id, group: 'Find the bug', exercise: { ...bug, type: 'dfa' }, broken, hint,
    ...(WORDS[bug.id] ?? { name: bug.id, text: bug.prompt }),
  })),
]

export function sentQuestion({ type, text, letters, answer }: Asked): Question {
  return {
    id: 'sent', group: 'Sent to you', name: 'the question in the link', text, sent: true,
    exercise: { id: 'sent', type, prompt: text, alphabet: [...letters], reference: answer },
  }
}
