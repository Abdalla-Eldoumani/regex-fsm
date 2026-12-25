import { describe, it, expect, vi } from 'vitest'
import { nfaToRegex, GNFA_START, GNFA_ACCEPT } from '@/core/algorithms/gnfa'
import { buildAvoidanceDFA } from '@/core/algorithms/avoidance'
import { buildNFA } from '@/core/algorithms/thompson'
import { simulateNFA } from '@/core/algorithms/simulate'
import { parse } from '@/core/regex/parser'
import { formatRegex } from '@/notation/format'
import { NFA } from '@/core/automata/types'
import { allStrings, matches } from '../../utils'

const ab = new Set(['a', 'b'])

function machine(accept: string[], ...edges: Array<[string, string | null, string]>): NFA {
  const ids = [...new Set(['q0', ...accept, ...edges.flatMap(([from, , to]) => [from, to])])]
  return {
    states: ids.map(id => ({ id })),
    transitions: edges.map(([from, symbol, to]) => ({ from, to, symbol })),
    startState: 'q0',
    acceptStates: accept,
    alphabet: ab,
  }
}

const text = (nfa: NFA) => formatRegex(nfaToRegex(nfa).regex, 'course')

describe('nfaToRegex', () => {
  it.each([
    ['a loop', machine(['q0'], ['q0', 'a', 'q0']), 'a*'],
    ['two edges in a row', machine(['q2'], ['q0', 'a', 'q1'], ['q1', 'b', 'q2']), 'ab'],
    ['two edges side by side', machine(['q1'], ['q0', 'a', 'q1'], ['q0', 'b', 'q1']), 'a + b'],
    ['a λ move', machine(['q1'], ['q0', null, 'q1'], ['q1', 'b', 'q1']), 'b*'],
    ['a loop in the middle', machine(['q2'], ['q0', 'a', 'q1'], ['q1', 'b', 'q1'], ['q1', 'a', 'q2']), 'ab*a'],
    ['no accept state', machine([], ['q0', 'a', 'q1']), '∅'],
    ['an accept state out of reach', machine(['q1'], ['q0', 'a', 'q0']), '∅'],
  ])('reads %s', (_name, nfa, expected) => {
    expect(text(nfa)).toBe(expected)
  })

  it.each(['a*', 'a+b', '(a+b)*abb', '(ab)*', '((a+b)(a+b))*', '(a+)b?'])('keeps the language of %s', source => {
    const nfa = buildNFA(parse(source))
    const { regex } = nfaToRegex(nfa)
    for (const word of allStrings('ab', 6)) {
      expect(matches(regex, word)).toBe(simulateNFA(nfa, word).accepted)
    }
  })

  it('records the machine after every state that goes', () => {
    const { regex, steps } = nfaToRegex(machine(['q1'], ['q0', 'a', 'q1'], ['q1', 'b', 'q1']))
    const lambda = { type: 'empty' }
    const a = { type: 'symbol', value: 'a' }
    const b = { type: 'symbol', value: 'b' }

    expect(steps.map(s => [s.step, s.eliminated, s.states])).toEqual([
      [0, null, [GNFA_START, 'q0', 'q1', GNFA_ACCEPT]],
      [1, 'q0', [GNFA_START, 'q1', GNFA_ACCEPT]],
      [2, 'q1', [GNFA_START, GNFA_ACCEPT]],
    ])
    expect(steps[0].edges).toEqual([
      { from: GNFA_START, to: 'q0', label: lambda },
      { from: 'q0', to: 'q1', label: a },
      { from: 'q1', to: GNFA_ACCEPT, label: lambda },
      { from: 'q1', to: 'q1', label: b },
    ])
    expect(steps[2].edges).toEqual([{ from: GNFA_START, to: GNFA_ACCEPT, label: regex }])
  })

  it('leaves the state that everything goes back to for last', () => {
    // Every state here goes back to q0. Taking q0 out first gives 24,000 characters.
    const { dfa } = buildAvoidanceDFA('ababababab', ab)
    expect(text(dfa).length).toBeLessThan(500)
  })

  it('stops when the labels take too long', () => {
    const { dfa } = buildAvoidanceDFA('abab', ab)
    let now = 0
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => (now += 500))
    try {
      expect(() => nfaToRegex(dfa)).toThrow(expect.objectContaining({ name: 'TooLargeError', reason: 'time-budget' }))
    } finally {
      clock.mockRestore()
    }
  })

  it('refuses a machine with more states than the page can draw', () => {
    const edges = Array.from({ length: 256 }, (_, i): [string, string, string] => [`q${i}`, 'a', `q${i + 1}`])
    expect(() => nfaToRegex(machine(['q256'], ...edges))).toThrow(expect.objectContaining({ reason: 'state-cap' }))
  })
})
