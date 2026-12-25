import { DFA, NFA, Transition } from '../automata/types'
import { assertWithinBounds, BOUNDS } from '../algorithms/bounds'
import { lambdaClosure, move } from '../algorithms/lambda'

export type SubsetStep =
  | { kind: 'subset-start'; state: string; set: string[] }
  | {
      kind: 'subset'
      from: string
      symbol: string
      /** Where the letter leads from the states in `from`. */
      move: string[]
      /** `move` and everything λ reaches from it. */
      closure: string[]
      to: string
      /** True the first time `to` turns up. */
      isNew: boolean
      /** Index into dfa.transitions. */
      transition: number
    }

export interface SubsetSteps {
  dfa: DFA
  /** The NFA states each DFA state stands for. ∅ stands for none. */
  sets: Map<string, string[]>
  /** The DFA states in the order they were found. */
  order: string[]
  steps: SubsetStep[]
}

/**
 * Subset construction the way it's done by hand: breadth first, letters in sorted order,
 * one step for every state and letter.
 */
export function subsetSteps(nfa: NFA, alphabet: Set<string> = nfa.alphabet): SubsetSteps {
  // Sorted by number, so q2 comes before q10.
  const ids = nfa.states.map(s => s.id).sort(new Intl.Collator('en', { numeric: true }).compare)
  const listed = (set: Set<string>) => ids.filter(id => set.has(id))
  const nameOf = (set: string[]) => (set.length === 0 ? '∅' : `{${[...set].sort().join(',')}}`)

  const startSet = listed(lambdaClosure(nfa, [nfa.startState]))
  const startState = nameOf(startSet)
  const sets = new Map([[startState, startSet]])
  const transitions: Transition[] = []
  const steps: SubsetStep[] = [{ kind: 'subset-start', state: startState, set: startSet }]

  const letters = [...alphabet].sort()
  const startedAt = performance.now()

  // A Map hands out entries that were added while it is being walked, so this is the queue.
  for (const [from, set] of sets) {
    for (const symbol of letters) {
      const moved = move(nfa, set, symbol)
      const closure = listed(lambdaClosure(nfa, [...moved]))
      const to = nameOf(closure)
      const isNew = !sets.has(to)
      if (isNew) sets.set(to, closure)
      assertWithinBounds(sets.size, BOUNDS.TIME_BUDGET_MS, startedAt)

      steps.push({
        kind: 'subset',
        from,
        symbol,
        move: listed(moved),
        closure,
        to,
        isNew,
        transition: transitions.length,
      })
      transitions.push({ from, to, symbol })
    }
  }

  const order = [...sets.keys()]
  return {
    dfa: {
      states: order.map(id => ({ id })),
      transitions,
      startState,
      acceptStates: order.filter(id => nfa.acceptStates.some(accept => sets.get(id)!.includes(accept))),
      alphabet: new Set(alphabet),
    },
    sets,
    order,
    steps,
  }
}
