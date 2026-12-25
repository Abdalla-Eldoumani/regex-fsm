import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { parseWithSpans } from '@/core/regex/parser'
import { nfaSteps } from '@/core/steps/nfaSteps'
import { simulateNFA } from '@/core/algorithms/simulate'
import { allStrings, matches, regexArb } from '../../utils'

describe('nfaSteps', () => {
  it('builds ab* from the letters up', () => {
    const { ast, spans } = parseWithSpans('ab*')
    const { nfa, steps } = nfaSteps(ast, spans)
    const moves = steps.map(step =>
      step.addedTransitions.map(i => {
        const { from, to, symbol } = nfa.transitions[i]
        return `${from} ${symbol ?? 'λ'} ${to}`
      })
    )

    expect(steps.map(({ rule, span, addedStates, start, accept }) => ({ rule, span, addedStates, start, accept }))).toEqual([
      { rule: 'letter', span: [0, 1], addedStates: ['q0', 'q1'], start: 'q0', accept: 'q1' },
      { rule: 'letter', span: [1, 2], addedStates: ['q2', 'q3'], start: 'q2', accept: 'q3' },
      { rule: 'star', span: [1, 3], addedStates: ['q4', 'q5'], start: 'q4', accept: 'q5' },
      { rule: 'concat', span: [0, 3], addedStates: [], start: 'q0', accept: 'q5' },
    ])
    expect(moves).toEqual([
      ['q0 a q1'],
      ['q2 b q3'],
      ['q4 λ q2', 'q4 λ q5', 'q3 λ q2', 'q3 λ q5'],
      ['q1 λ q4'],
    ])
  })

  it('names the rule for every kind of node', () => {
    const { ast } = parseWithSpans('∅?(a + λ)+')
    expect(nfaSteps(ast).steps.map(step => step.rule)).toEqual([
      'emptyset', 'optional', 'letter', 'lambda', 'union', 'plus', 'concat',
    ])
  })

  it('has a working piece for the node after every step, and the whole NFA at the end', () => {
    const words = allStrings('ab', 4)

    fc.assert(
      fc.property(regexArb(), ast => {
        const { nfa, steps } = nfaSteps(ast)
        const states: string[] = []
        const drawn: number[] = []

        for (const step of steps) {
          states.push(...step.addedStates)
          drawn.push(...step.addedTransitions)
          const transitions = drawn.map(i => nfa.transitions[i])
          for (const { from, to } of transitions) expect(states).toEqual(expect.arrayContaining([from, to]))

          const piece = { ...nfa, transitions, startState: step.start, acceptStates: [step.accept] }
          for (const word of words) {
            expect(simulateNFA(piece, word).accepted).toBe(matches(step.node, word))
          }
        }

        expect([...states].sort()).toEqual(nfa.states.map(s => s.id).sort())
        expect([...drawn].sort((x, y) => x - y)).toEqual(nfa.transitions.map((_, i) => i))
        const last = steps[steps.length - 1]
        expect(last).toMatchObject({ node: ast, start: nfa.startState, accept: nfa.acceptStates[0] })
      }),
      { seed: 351, numRuns: 150 }
    )
  })

  it('agrees with a brute-force matcher on every string up to length 6', () => {
    const words = allStrings('ab', 6)
    fc.assert(
      fc.property(regexArb(), ast => {
        const { nfa } = nfaSteps(ast)
        for (const word of words) expect(simulateNFA(nfa, word).accepted).toBe(matches(ast, word))
      }),
      { seed: 352, numRuns: 150 }
    )
  })
})
