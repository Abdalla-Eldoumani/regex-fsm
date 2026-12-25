import { DFA, BOUNDS } from '../automata/types'
import { assertWithinBounds } from './bounds'
import { completeDFA } from './complement'

/** Which side accepts the counterexample. The other side rejects it. */
export type AcceptedBy = 'student' | 'reference'

export type Equivalence =
  | { equivalent: true }
  | { equivalent: false; counterexample: string; acceptedBy: AcceptedBy }

function buildDelta(dfa: DFA): Map<string, string> {
  const delta = new Map<string, string>()
  for (const t of dfa.transitions) {
    delta.set(`${t.from},${t.symbol}`, t.to)
  }
  return delta
}

/** Do both accept the same strings? `a` is the student's DFA and `b` the reference. */
export function equivalence(a: DFA, b: DFA, sigma?: Set<string>): Equivalence {
  // Breadth-first over pairs of states, so the first pair where only one side accepts is
  // reached by a shortest string. Both machines are completed over the same alphabet first,
  // because a missing edge would hide a difference.
  const alphabet = sigma ?? new Set<string>([...a.alphabet, ...b.alphabet])
  const ca = completeDFA(a, alphabet).dfa
  const cb = completeDFA(b, alphabet).dfa

  const deltaA = buildDelta(ca)
  const deltaB = buildDelta(cb)

  const acceptA = new Set(ca.acceptStates)
  const acceptB = new Set(cb.acceptStates)

  // Sorted, so that ab comes back and not ba when both would do.
  const symbols = [...alphabet].sort((x, y) => x.localeCompare(y))

  const startedAt = performance.now()
  const startKey = `${ca.startState} ${cb.startState}`

  // How each pair was reached first. The start pair has no way in.
  const parent = new Map<string, { prev: string; symbol: string } | null>()
  parent.set(startKey, null)
  const queue: Array<{ a: string; b: string; key: string }> = [
    { a: ca.startState, b: cb.startState, key: startKey },
  ]

  while (queue.length > 0) {
    assertWithinBounds(parent.size, BOUNDS.TIME_BUDGET_MS, startedAt)
    const cur = queue.shift()!

    const inA = acceptA.has(cur.a)
    const inB = acceptB.has(cur.b)
    if (inA !== inB) {
      // Read the string backwards, from this pair to the start.
      const path: string[] = []
      let k: string = cur.key
      for (;;) {
        const p = parent.get(k)
        if (!p) break
        path.push(p.symbol)
        k = p.prev
      }
      path.reverse()
      return {
        equivalent: false,
        counterexample: path.join(''),
        acceptedBy: inA ? 'student' : 'reference',
      }
    }

    for (const x of symbols) {
      const na = deltaA.get(`${cur.a},${x}`)!
      const nb = deltaB.get(`${cur.b},${x}`)!
      const key = `${na} ${nb}`
      if (!parent.has(key)) {
        parent.set(key, { prev: cur.key, symbol: x })
        assertWithinBounds(parent.size, BOUNDS.TIME_BUDGET_MS, startedAt)
        queue.push({ a: na, b: nb, key })
      }
    }
  }

  return { equivalent: true }
}
