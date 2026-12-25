import { describe, it, expect } from 'vitest'
import { automatonToCSV } from './automatonToCSV'
import type { Automaton } from '@/core/automata/types'

const nfa: Automaton = {
  states: [{ id: 'q0' }, { id: 'q1' }, { id: 'q2' }],
  transitions: [
    { from: 'q0', to: 'q2', symbol: 'a' },
    { from: 'q0', to: 'q1', symbol: 'a' },
    { from: 'q1', to: 'q2', symbol: null },
    { from: 'q2', to: 'q0', symbol: 'b' },
  ],
  startState: 'q0',
  acceptStates: ['q0', 'q2'],
  alphabet: new Set(['b', 'a']),
}

const withStates = (...ids: string[]): Automaton => ({
  states: ids.map(id => ({ id })),
  transitions: [],
  startState: '',
  acceptStates: [],
  alphabet: new Set(),
})

describe('automatonToCSV', () => {
  it('gives the transition table, with a column for λ when there is a λ-move', () => {
    expect(automatonToCSV(nfa)).toBe(
      ['State,a,b,λ', '→ ✓ q0,"{q1,q2}",∅,∅', 'q1,∅,∅,q2', '✓ q2,∅,q0,∅'].join('\n')
    )
    const dfa = { ...nfa, transitions: nfa.transitions.filter(t => t.symbol !== null) }
    expect(automatonToCSV(dfa).split('\n')[0]).toBe('State,a,b')
  })

  it.each([
    ['=1+1', "'=1+1"],
    ['+x', "'+x"],
    ['-x', "'-x"],
    ['@x', "'@x"],
    ['=SUM(A1,B1)', `"'=SUM(A1,B1)"`],
    ['q"0', '"q""0"'],
    ['two\nlines', '"two\nlines"'],
  ])('writes the name %j so that a spreadsheet shows it', (name, cell) => {
    expect(automatonToCSV(withStates(name))).toBe(`State\n${cell}`)
  })

  it('gives only the headings for a machine with no states', () => {
    expect(automatonToCSV(withStates())).toBe('State')
  })
})
