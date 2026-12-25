import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { nfaToRegex, GNFA_START, GNFA_ACCEPT, type GnfaSnapshot } from '@/core/algorithms/gnfa'
import { buildNFA } from '@/core/algorithms/thompson'
import { nfaToDFA } from '@/core/algorithms/subset'
import { simulateDFA, simulateNFA } from '@/core/algorithms/simulate'
import { NFA } from '@/core/automata/types'
import { allStrings, matches } from '../../utils'

const WORDS = allStrings('ab', 6)
const RUNS = { seed: 0x6f2a, numRuns: 100 }

const nfaArb: fc.Arbitrary<NFA> = fc.integer({ min: 1, max: 4 }).chain(count => {
  const ids = Array.from({ length: count }, (_, i) => `q${i}`)
  const id = fc.constantFrom(...ids)
  return fc.record({
    states: fc.constant(ids.map(id => ({ id }))),
    transitions: fc.array(fc.record({ from: id, to: id, symbol: fc.constantFrom('a', 'b', null) }), { maxLength: 8 }),
    startState: fc.constant('q0'),
    acceptStates: fc.subarray(ids),
    alphabet: fc.constant(new Set(['a', 'b'])),
  })
})

// The snapshot as an ordinary NFA: each edge is swapped for a machine for its label.
function asNFA({ states, edges }: GnfaSnapshot): NFA {
  const nfa: NFA = {
    states: states.map(id => ({ id })),
    transitions: [],
    startState: GNFA_START,
    acceptStates: [GNFA_ACCEPT],
    alphabet: new Set(['a', 'b']),
  }
  edges.forEach(({ from, to, label }, i) => {
    const piece = buildNFA(label)
    const name = (id: string) => `edge ${i} ${id}`
    nfa.states.push(...piece.states.map(s => ({ id: name(s.id) })))
    nfa.transitions.push(
      { from, to: name(piece.startState), symbol: null },
      ...piece.transitions.map(t => ({ from: name(t.from), to: name(t.to), symbol: t.symbol })),
      ...piece.acceptStates.map(id => ({ from: name(id), to, symbol: null }))
    )
  })
  return nfa
}

describe('nfaToRegex on random machines', () => {
  it('keeps the language after every state that goes', () => {
    fc.assert(
      fc.property(nfaArb, nfa => {
        const expected = WORDS.map(word => simulateNFA(nfa, word).accepted)
        for (const snap of nfaToRegex(nfa).steps) {
          const dfa = nfaToDFA(asNFA(snap))
          expect(WORDS.map(word => simulateDFA(dfa, word).accepted)).toEqual(expected)
        }
      }),
      RUNS
    )
  })

  it('ends with an expression for the same language', () => {
    fc.assert(
      fc.property(nfaArb, nfa => {
        const { regex } = nfaToRegex(nfa)
        for (const word of WORDS) expect(matches(regex, word)).toBe(simulateNFA(nfa, word).accepted)
      }),
      RUNS
    )
  })
})
