import type { Automaton } from '@/core/automata/types'

export type Kind =
  | { is: 'dfa' }
  // The first state with a choice, and what it has the choice on.
  | { is: 'nfa'; state: string; symbol: string | null; moves: number }
  // The first state with a letter missing, and how many more moves are missing after it.
  | { is: 'partial'; state: string; letters: string[]; others: number }

export function kindOf(machine: Automaton): Kind {
  const letters = [...machine.alphabet].sort()
  const missing: { state: string; letters: string[] }[] = []
  for (const { id: state } of machine.states) {
    const moves = (symbol: string | null) => machine.transitions.filter(t => t.from === state && t.symbol === symbol).length
    if (moves(null) > 0) return { is: 'nfa', state, symbol: null, moves: moves(null) }
    const many = letters.find(l => moves(l) > 1)
    if (many) return { is: 'nfa', state, symbol: many, moves: moves(many) }
    const without = letters.filter(l => moves(l) === 0)
    if (without.length > 0) missing.push({ state, letters: without })
  }
  if (missing.length === 0) return { is: 'dfa' }
  const [first, ...rest] = missing
  return { is: 'partial', ...first, others: rest.reduce((n, m) => n + m.letters.length, 0) }
}
