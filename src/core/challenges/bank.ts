import { Exercise } from './types'

export const CHALLENGES: readonly Exercise[] = [
  {
    id: 'dfa-ends-ab',
    type: 'dfa',
    prompt: 'Build a DFA over Σ = {a, b} that accepts exactly the strings ending in "ab".',
    alphabet: ['a', 'b'],
    reference: '(a + b)*ab',
  },
  {
    id: 'dfa-even-as',
    type: 'dfa',
    prompt: 'Build a DFA over Σ = {a, b} that accepts exactly the strings with an even number of a’s.',
    alphabet: ['a', 'b'],
    reference: 'b*(ab*ab*)*',
  },
  {
    id: 'nfa-contains-aa',
    type: 'nfa',
    prompt: 'Build an NFA over Σ = {a, b} that accepts exactly the strings containing "aa".',
    alphabet: ['a', 'b'],
    reference: '(a + b)*aa(a + b)*',
  },
  {
    id: 'nfa-starts-a',
    type: 'nfa',
    prompt: 'Build an NFA over Σ = {a, b} that accepts exactly the strings starting with "a".',
    alphabet: ['a', 'b'],
    reference: 'a(a + b)*',
  },
  {
    id: 'regex-ends-b',
    type: 'regex',
    prompt: 'Write a regular expression over Σ = {a, b} for the strings ending in "b".',
    alphabet: ['a', 'b'],
    reference: '(a + b)*b',
  },
]
