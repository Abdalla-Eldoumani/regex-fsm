import { describe, it, expect } from 'vitest'
import { automatonToDescription } from './describe'
import type { Automaton } from '@/core/automata/types'

describe('automatonToDescription', () => {
  it('says every part of the machine', () => {
    const nfa: Automaton = {
      states: [{ id: 'q0' }, { id: 'q1' }, { id: '∅' }],
      transitions: [
        { from: 'q0', to: 'q1', symbol: 'b' },
        { from: 'q0', to: '∅', symbol: null },
        { from: '∅', to: '∅', symbol: 'a' },
      ],
      startState: 'q0',
      acceptStates: ['q1'],
      alphabet: new Set(['b', 'a']),
    }
    expect(automatonToDescription(nfa)).toBe(
      'Finite automaton (Q, Σ, δ, q₀, A). Σ = {a, b}. 3 states: q0, q1, ∅. Start state: q0. ' +
        'Accepting set A = {q1}. Transitions: q0 on b to q1; q0 on λ to ∅; ∅ on a to ∅. ' +
        'q1 has no outgoing transitions.'
    )
  })

  it('has a word for what is missing', () => {
    const one: Automaton = { states: [{ id: 'q0' }], transitions: [], startState: 'q0', acceptStates: [], alphabet: new Set() }
    expect(automatonToDescription(one)).toBe(
      'Finite automaton (Q, Σ, δ, q₀, A). Σ = ∅. 1 state: q0. Start state: q0. ' +
        'Accepting set A = ∅. Transitions: none. q0 has no outgoing transitions.'
    )
    expect(automatonToDescription({ ...one, states: [], startState: '' })).toContain('No states.')
  })
})
