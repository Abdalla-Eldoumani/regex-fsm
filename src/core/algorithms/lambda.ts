import { NFA } from '../automata/types'

export function lambdaClosure(nfa: NFA, stateIds: string[]): Set<string> {
  const result = new Set<string>(stateIds)
  const stack = [...stateIds]

  while (stack.length > 0) {
    const current = stack.pop()!

    nfa.transitions
      .filter(t => t.from === current && t.symbol === null)
      .forEach(t => {
        if (!result.has(t.to)) {
          result.add(t.to)
          stack.push(t.to)
        }
      })
  }

  return result
}

/** Where `symbol` leads from these states, before any λ-moves. */
export function move(nfa: NFA, stateIds: Iterable<string>, symbol: string): Set<string> {
  const from = new Set(stateIds)
  return new Set(nfa.transitions.filter(t => from.has(t.from) && t.symbol === symbol).map(t => t.to))
}
