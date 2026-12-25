import type { DFA } from '@/core/automata/types'

// The first few strings, shortest first, that a DFA answers this way.
export function shortest(dfa: DFA, accepted: boolean, count: number, longest = 8): string[] {
  const go = new Map(dfa.transitions.map(t => [`${t.from}\n${t.symbol}`, t.to]))
  const accepts = new Set(dfa.acceptStates)
  const letters = [...dfa.alphabet].sort()
  const found: string[] = []
  let line: [string, string][] = [['', dfa.startState]]
  for (let length = 0; length <= longest && line.length > 0; length++) {
    for (const [text, state] of line) {
      if (accepts.has(state) === accepted) found.push(text)
      if (found.length === count) return found
    }
    // A few hundred strings of one length are plenty to find examples in.
    line = line.flatMap(([text, state]) => letters.flatMap(l => {
      const to = go.get(`${state}\n${l}`)
      return to === undefined ? [] : [[text + l, to] as [string, string]]
    })).slice(0, 600)
  }
  return found
}
