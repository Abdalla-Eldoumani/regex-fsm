import { describe, it, expect } from 'vitest'
import { simulateNFA, simulateDFA } from '@/core/algorithms/simulate'
import { nfaToDFA } from '@/core/algorithms/subset'
import type { NFA } from '@/core/automata/types'

// Thompson's NFAs never have a λ-move out of the last state, so they can't show whether the
// λ-moves after a letter are followed. These are built by hand to do that.

// q0 -a-> q1 -λ-> q2, and q2 accepts
function symbolThenLambda(): NFA {
  return {
    states: [{ id: 'q0' }, { id: 'q1' }, { id: 'q2' }],
    transitions: [
      { from: 'q0', to: 'q1', symbol: 'a' },
      { from: 'q1', to: 'q2', symbol: null },
    ],
    startState: 'q0',
    acceptStates: ['q2'],
    alphabet: new Set(['a']),
  }
}

// q0 -λ-> q1, and q1 accepts
function startLambda(): NFA {
  return {
    states: [{ id: 'q0' }, { id: 'q1' }],
    transitions: [{ from: 'q0', to: 'q1', symbol: null }],
    startState: 'q0',
    acceptStates: ['q1'],
    alphabet: new Set(['a']),
  }
}

// q0 -a-> q1 -λ-> q2 -λ-> q3, and q3 accepts. A λ-move back from q2 to q1 makes a loop.
function symbolThenLambdaChain(): NFA {
  return {
    states: [{ id: 'q0' }, { id: 'q1' }, { id: 'q2' }, { id: 'q3' }],
    transitions: [
      { from: 'q0', to: 'q1', symbol: 'a' },
      { from: 'q1', to: 'q2', symbol: null },
      { from: 'q2', to: 'q3', symbol: null },
      { from: 'q2', to: 'q1', symbol: null },
    ],
    startState: 'q0',
    acceptStates: ['q3'],
    alphabet: new Set(['a']),
  }
}

describe('λ-moves after a letter', () => {
  describe('NFA simulation', () => {
    it('reaches an accept state through a lambda move after consuming a symbol', () => {
      const nfa = symbolThenLambda()
      expect(simulateNFA(nfa, 'a').accepted).toBe(true)
      expect(simulateNFA(nfa, '').accepted).toBe(false)
      expect(simulateNFA(nfa, 'aa').accepted).toBe(false)
    })

    it('closes the start configuration before checking the empty string', () => {
      const nfa = startLambda()
      expect(simulateNFA(nfa, '').accepted).toBe(true)
      expect(simulateNFA(nfa, 'a').accepted).toBe(false)
    })

    it('follows a lambda chain with a cycle after a symbol without looping forever', () => {
      const nfa = symbolThenLambdaChain()
      expect(simulateNFA(nfa, 'a').accepted).toBe(true)
      expect(simulateNFA(nfa, '').accepted).toBe(false)
    })
  })

  describe('subset construction', () => {
    it('makes the post-symbol DFA subset accepting via the lambda closure', () => {
      const dfa = nfaToDFA(symbolThenLambda())
      expect(simulateDFA(dfa, 'a').accepted).toBe(true)
      expect(simulateDFA(dfa, '').accepted).toBe(false)
    })

    it('puts the lambda-closed start set into the start DFA state', () => {
      const dfa = nfaToDFA(startLambda())
      expect(dfa.acceptStates).toContain(dfa.startState)
      expect(simulateDFA(dfa, '').accepted).toBe(true)
    })

    it('agrees with NFA simulation across the lambda-chain automaton', () => {
      const nfa = symbolThenLambdaChain()
      const dfa = nfaToDFA(nfa)
      for (const s of ['', 'a', 'aa', 'aaa']) {
        expect(simulateDFA(dfa, s).accepted).toBe(simulateNFA(nfa, s).accepted)
      }
    })
  })
})
