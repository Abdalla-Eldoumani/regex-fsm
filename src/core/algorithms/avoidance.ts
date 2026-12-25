import { DFA } from '../automata/types'

export interface AvoidanceDFAResult {
  dfa: DFA
  description: string
}

const TRAP = '∅'

// State q_i means that the last i letters read are the first i of the pattern, and that
// no longer start of it fits. This gives the i after one more letter.
function nextMatch(pattern: string, i: number, letter: string): number {
  const read = pattern.slice(0, i) + letter
  let next = Math.min(read.length, pattern.length)
  while (!read.endsWith(pattern.slice(0, next))) next--
  return next
}

/** The strings that don't contain the pattern. */
export function buildAvoidanceDFA(pattern: string, alphabet: Set<string>): AvoidanceDFAResult {
  const n = pattern.length
  const ids = Array.from({ length: n + 1 }, (_, i) => (i === n ? TRAP : `q${i}`))
  return {
    dfa: {
      states: ids.map(id => ({ id })),
      transitions: ids.flatMap((from, i) =>
        [...alphabet].map(symbol => ({ from, to: i === n ? TRAP : ids[nextMatch(pattern, i, symbol)], symbol }))
      ),
      startState: ids[0],
      acceptStates: ids.slice(0, n),
      alphabet,
    },
    description: `DFA accepting strings that do not contain "${pattern}"`,
  }
}

/** The strings that don't start with the pattern. */
export function buildNotStartsWithDFA(pattern: string, alphabet: Set<string>): AvoidanceDFAResult {
  const n = pattern.length
  const ids = Array.from({ length: n + 1 }, (_, i) => (i === n ? TRAP : `q${i}`))
  const symbols = [...alphabet]
  return {
    dfa: {
      states: [...ids, 'qA'].map(id => ({ id })),
      transitions: [
        // One wrong letter settles it, and after that anything goes (qA).
        ...ids.slice(0, n).flatMap((from, i) =>
          symbols.map(symbol => ({ from, to: symbol === pattern[i] ? ids[i + 1] : 'qA', symbol }))
        ),
        ...['qA', TRAP].flatMap(id => symbols.map(symbol => ({ from: id, to: id, symbol }))),
      ],
      startState: ids[0],
      acceptStates: [...ids.slice(0, n), 'qA'],
      alphabet,
    },
    description: `DFA accepting strings that do not start with "${pattern}"`,
  }
}

/** The strings that don't end with the pattern. */
export function buildNotEndsWithDFA(pattern: string, alphabet: Set<string>): AvoidanceDFAResult {
  const n = pattern.length
  const ids = Array.from({ length: n + 1 }, (_, i) => `q${i}`)
  return {
    dfa: {
      states: ids.map(id => ({ id })),
      transitions: ids.flatMap((from, i) =>
        [...alphabet].map(symbol => ({ from, to: ids[nextMatch(pattern, i, symbol)], symbol }))
      ),
      startState: ids[0],
      acceptStates: ids.slice(0, n),
      alphabet,
    },
    description: `DFA accepting strings that do not end with "${pattern}"`,
  }
}
