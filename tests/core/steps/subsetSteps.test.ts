import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { NFA } from '@/core/automata/types'
import { parse } from '@/core/regex/parser'
import { buildNFA } from '@/core/algorithms/thompson'
import { subsetSteps } from '@/core/steps/subsetSteps'
import { simulateDFA } from '@/core/algorithms/simulate'
import { allStrings, matches, regexArb } from '../../utils'

// λ-closure done the slow way: go over every λ-move until nothing new turns up.
function closureByHand(nfa: NFA, from: string[]): string[] {
  const found = new Set(from)
  let size
  do {
    size = found.size
    for (const t of nfa.transitions) if (t.symbol === null && found.has(t.from)) found.add(t.to)
  } while (found.size > size)
  return [...found]
}

function moveByHand(nfa: NFA, from: string[], symbol: string): string[] {
  return [...new Set(nfa.transitions.filter(t => t.symbol === symbol && from.includes(t.from)).map(t => t.to))]
}

const sorted = (list: string[]) => [...list].sort()

describe('subsetSteps', () => {
  it('determinizes ab* breadth first, with ∅ found like any other state', () => {
    const { dfa, sets, order, steps } = subsetSteps(buildNFA(parse('ab*')))

    expect(order).toEqual(['{q0}', '{q1,q2,q4,q5}', '∅', '{q2,q3,q5}'])
    expect(sets.get('∅')).toEqual([])
    expect(steps.slice(0, 5)).toEqual([
      { kind: 'subset-start', state: '{q0}', set: ['q0'] },
      {
        kind: 'subset', from: '{q0}', symbol: 'a', transition: 0,
        move: ['q1'], closure: ['q1', 'q2', 'q4', 'q5'], to: '{q1,q2,q4,q5}', isNew: true,
      },
      { kind: 'subset', from: '{q0}', symbol: 'b', transition: 1, move: [], closure: [], to: '∅', isNew: true },
      {
        kind: 'subset', from: '{q1,q2,q4,q5}', symbol: 'a', transition: 2,
        move: [], closure: [], to: '∅', isNew: false,
      },
      {
        kind: 'subset', from: '{q1,q2,q4,q5}', symbol: 'b', transition: 3,
        move: ['q3'], closure: ['q2', 'q3', 'q5'], to: '{q2,q3,q5}', isNew: true,
      },
    ])
    expect(dfa.startState).toBe('{q0}')
    expect(dfa.acceptStates).toEqual(['{q1,q2,q4,q5}', '{q2,q3,q5}'])
  })

  it('lists q2 before q10', () => {
    const { steps } = subsetSteps(buildNFA(parse('(a + b)*abb')))
    expect(steps[0]).toMatchObject({ set: ['q0', 'q2', 'q4', 'q6', 'q7', 'q8'] })
    const closures = steps.flatMap(step => (step.kind === 'subset' ? [step.closure] : []))
    for (const closure of closures) {
      const numbers = closure.map(id => Number(id.slice(1)))
      expect(numbers).toEqual([...numbers].sort((x, y) => x - y))
    }
  })

  it('gives the finished DFA when the steps are replayed', () => {
    fc.assert(
      fc.property(regexArb(), fc.constantFrom('ab', 'ba', 'bca'), (ast, letters) => {
        const nfa = buildNFA(ast)
        const { dfa, sets, order, steps } = subsetSteps(nfa, new Set(letters))
        const [start, ...rest] = steps
        if (start.kind !== 'subset-start') throw new Error('the first step has to be the start state')

        const states = [start.state]
        const transitions: typeof dfa.transitions = []
        expect(sorted(start.set)).toEqual(sorted(closureByHand(nfa, [nfa.startState])))

        for (const step of rest) {
          if (step.kind !== 'subset') throw new Error('only the first step is a start')
          const from = sets.get(step.from)!
          expect(states).toContain(step.from)
          expect(sorted(step.move)).toEqual(sorted(moveByHand(nfa, from, step.symbol)))
          expect(sorted(step.closure)).toEqual(sorted(closureByHand(nfa, step.move)))
          expect(step.closure).toEqual(sets.get(step.to))
          expect(step.isNew).toBe(!states.includes(step.to))
          expect(step.transition).toBe(transitions.length)
          if (step.isNew) states.push(step.to)
          transitions.push({ from: step.from, to: step.to, symbol: step.symbol })
        }

        expect(states).toEqual(order)
        expect(dfa.states.map(s => s.id)).toEqual(order)
        expect(dfa.transitions).toEqual(transitions)
        // One step for every state and letter, states in the order they were found.
        expect(transitions.map(t => [t.from, t.symbol])).toEqual(
          order.flatMap(state => sorted([...letters]).map(letter => [state, letter]))
        )
      }),
      { seed: 353, numRuns: 150 }
    )
  })

  it('agrees with a brute-force matcher on every string up to length 6', () => {
    const words = allStrings('ab', 6)
    fc.assert(
      fc.property(regexArb(), ast => {
        const { dfa } = subsetSteps(buildNFA(ast), new Set('ab'))
        for (const word of words) expect(simulateDFA(dfa, word).accepted).toBe(matches(ast, word))
      }),
      { seed: 354, numRuns: 150 }
    )
  })
})
