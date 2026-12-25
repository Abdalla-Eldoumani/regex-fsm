import type { Automaton } from '@/core/automata/types'

/** The transition table as text: a row of headings, then a row for each state. → is on the
 *  start state and ✓ on the ones that accept. */
export function transitionTable(automaton: Automaton): string[][] {
  const letters: (string | null)[] = [...automaton.alphabet].sort()
  if (automaton.transitions.some(t => t.symbol === null)) letters.push(null)

  const targets = (from: string, symbol: string | null) => {
    const ids = automaton.transitions.filter(t => t.from === from && t.symbol === symbol).map(t => t.to).sort()
    if (ids.length === 0) return '∅'
    return ids.length === 1 ? ids[0] : `{${ids.join(',')}}`
  }

  const accepting = new Set(automaton.acceptStates)
  return [
    ['State', ...letters.map(symbol => symbol ?? 'λ')],
    ...automaton.states.map(({ id }) => [
      (id === automaton.startState ? '→ ' : '') + (accepting.has(id) ? '✓ ' : '') + id,
      ...letters.map(symbol => targets(id, symbol)),
    ]),
  ]
}
