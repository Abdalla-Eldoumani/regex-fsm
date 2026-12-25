import { DFA, Transition } from '../automata/types'

export interface CompleteResult {
  dfa: DFA
  trapAdded: boolean
  addedEdges: Transition[]
}

function sortedStates(ids: string[]): { id: string }[] {
  return [...ids].sort((a, b) => a.localeCompare(b)).map((id) => ({ id }))
}

/** Sends every missing move to a trap. A DFA with nothing missing comes back as it is. */
export function completeDFA(dfa: DFA, overAlphabet?: Set<string>): CompleteResult {
  const alphabet = overAlphabet ?? dfa.alphabet
  const ids = new Set(dfa.states.map((s) => s.id))

  // The ∅ a DFA already has can take the moves, unless it lets strings through. After a
  // complement it accepts, and then the missing moves need a trap of their own.
  let trap = '∅'
  const leaks = dfa.acceptStates.includes(trap) || dfa.transitions.some((t) => t.from === trap && t.to !== trap)
  while (leaks && ids.has(trap)) trap += '′'

  const have = new Set(dfa.transitions.map((t) => `${t.from},${t.symbol}`))
  const addedEdges: Transition[] = []
  for (const id of ids) {
    for (const symbol of alphabet) {
      if (!have.has(`${id},${symbol}`)) addedEdges.push({ from: id, to: trap, symbol })
    }
  }
  if (addedEdges.length === 0) return { dfa, trapAdded: false, addedEdges }

  const trapAdded = !ids.has(trap)
  const loops = trapAdded ? [...alphabet].map((symbol) => ({ from: trap, to: trap, symbol })) : []
  return {
    dfa: {
      states: sortedStates([...ids.add(trap)]),
      transitions: [...dfa.transitions, ...addedEdges, ...loops],
      startState: dfa.startState,
      acceptStates: [...dfa.acceptStates],
      alphabet: new Set(alphabet),
    },
    trapAdded,
    addedEdges,
  }
}

export interface ComplementStep {
  step: number
  stage: 'original' | 'completed' | 'flipped'
  dfa: DFA
  addedTrap?: boolean
  addedEdges?: Transition[]
  note: string
}

export interface ComplementResult {
  dfa: DFA
  steps: ComplementStep[]
}

/** The strings over the alphabet that the DFA rejects (Theorem 4.23 in the course notes).
 *  Pass the alphabet of the language when the DFA doesn't use all of it: a DFA for a* over
 *  {a, b} may never have heard of b. */
export function complementDFA(input: DFA, overAlphabet?: Set<string>): ComplementResult {
  const sigma = overAlphabet
    ? new Set<string>([...overAlphabet, ...input.alphabet])
    : input.alphabet
  // Completing has to come first. A string that runs out of moves is rejected, so the
  // complement needs a state to accept it in.
  const { dfa: completed, trapAdded, addedEdges } = completeDFA(input, sigma)

  const wasAccept = new Set(completed.acceptStates)
  const flippedAccept = completed.states
    .map((s) => s.id)
    .filter((id) => !wasAccept.has(id))
    .sort((a, b) => a.localeCompare(b))

  const flipped: DFA = {
    ...completed,
    acceptStates: flippedAccept,
  }

  return {
    dfa: flipped,
    steps: [
      {
        step: 0,
        stage: 'original',
        dfa: input,
        note: 'Original DFA over Σ (may be incomplete if hand-built)',
      },
      {
        step: 1,
        stage: 'completed',
        dfa: completed,
        addedTrap: trapAdded,
        addedEdges,
        note: 'Complete: add the trap ∅ and route every missing transition to it',
      },
      {
        step: 2,
        stage: 'flipped',
        dfa: flipped,
        note: 'Flip accepting and non-accepting over Σ (∅ becomes accepting)',
      },
    ],
  }
}
