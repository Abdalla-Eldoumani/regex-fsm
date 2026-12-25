import { DFA, Transition, BOUNDS } from '../automata/types'
import { assertWithinBounds } from './bounds'
import { completeDFA } from './complement'

// Union and intersection by running both DFAs at once. The only difference is which pairs
// accept: one of the two is enough for a union, an intersection needs both.

export type ProductMode = 'union' | 'intersection'

export interface ProductStep {
  step: number
  /** The pair this step adds. Step 0 has the start pair and adds nothing. */
  added: { a: string; b: string } | null
  /** The pairs and moves found so far. */
  states: string[]
  transitions: Transition[]
  note: string
}

export interface ProductResult {
  dfa: DFA
  mode: ProductMode
  steps: ProductStep[]
}

function pairId(a: string, b: string): string {
  return `(${a},${b})`
}

function buildDelta(dfa: DFA): Map<string, string> {
  const delta = new Map<string, string>()
  for (const t of dfa.transitions) {
    delta.set(`${t.from},${t.symbol}`, t.to)
  }
  return delta
}

function sortStates(ids: string[]): string[] {
  return [...ids].sort((a, b) => a.localeCompare(b))
}

function sortTransitions(transitions: Transition[]): Transition[] {
  return [...transitions].sort((x, y) => {
    if (x.from !== y.from) return x.from.localeCompare(y.from)
    if (x.to !== y.to) return x.to.localeCompare(y.to)
    return `${x.symbol}`.localeCompare(`${y.symbol}`)
  })
}

export function productDFA(a: DFA, b: DFA, mode: ProductMode): ProductResult {
  // One of them may not know a letter that the other one uses. Completing both over all the
  // letters gives every pair a move.
  const alphabet = new Set<string>([...a.alphabet, ...b.alphabet])
  const ca = completeDFA(a, alphabet).dfa
  const cb = completeDFA(b, alphabet).dfa

  const deltaA = buildDelta(ca)
  const deltaB = buildDelta(cb)

  const startedAt = performance.now()
  const startPair = pairId(ca.startState, cb.startState)

  const seen = new Map<string, { a: string; b: string }>()
  seen.set(startPair, { a: ca.startState, b: cb.startState })
  const worklist: Array<{ a: string; b: string }> = [
    { a: ca.startState, b: cb.startState },
  ]
  const transitions: Transition[] = []

  const steps: ProductStep[] = [
    {
      step: 0,
      added: null,
      states: [startPair],
      transitions: [],
      note: `Seed the start pair ${startPair}`,
    },
  ]

  let step = 1
  while (worklist.length > 0) {
    assertWithinBounds(seen.size, BOUNDS.TIME_BUDGET_MS, startedAt)
    // Oldest first, so the steps spread out from the start pair.
    const cur = worklist.shift()!
    const from = pairId(cur.a, cur.b)

    for (const x of alphabet) {
      const na = deltaA.get(`${cur.a},${x}`)!
      const nb = deltaB.get(`${cur.b},${x}`)!
      const to = pairId(na, nb)
      transitions.push({ from, to, symbol: x })

      if (!seen.has(to)) {
        seen.set(to, { a: na, b: nb })
        worklist.push({ a: na, b: nb })
        assertWithinBounds(seen.size, BOUNDS.TIME_BUDGET_MS, startedAt)
        steps.push({
          step,
          added: { a: na, b: nb },
          states: sortStates([...seen.keys()]),
          transitions: sortTransitions(transitions),
          note: `Add pair ${to}`,
        })
        step += 1
      }
    }
  }

  const acceptA = new Set(ca.acceptStates)
  const acceptB = new Set(cb.acceptStates)
  const acceptStates: string[] = []
  for (const [id, { a: qa, b: qb }] of seen) {
    const accept =
      mode === 'union'
        ? acceptA.has(qa) || acceptB.has(qb)
        : acceptA.has(qa) && acceptB.has(qb)
    if (accept) acceptStates.push(id)
  }

  const dfa: DFA = {
    states: sortStates([...seen.keys()]).map((id) => ({ id })),
    transitions,
    startState: startPair,
    acceptStates: acceptStates.sort((x, y) => x.localeCompare(y)),
    alphabet,
  }

  return { dfa, mode, steps }
}
