import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { DFA } from '@/core/automata/types'
import { parse } from '@/core/regex/parser'
import { buildNFA } from '@/core/algorithms/thompson'
import { nfaToDFA } from '@/core/algorithms/subset'
import { minimizeSteps } from '@/core/steps/minimizeSteps'
import { simulateDFA } from '@/core/algorithms/simulate'
import { allStrings, matches, regexArb } from '../../utils'

function goesTo(dfa: DFA, state: string, symbol: string): string {
  return dfa.transitions.find(t => t.from === state && t.symbol === symbol)!.to
}

// Groups are compared without caring about their order.
const asSets = (groups: string[][]) => groups.map(group => [...group].sort().join(' ')).sort()

describe('minimizeSteps', () => {
  it('merges the two accepting states of ab*', () => {
    const { dfa, groups, steps } = minimizeSteps(nfaToDFA(buildNFA(parse('ab*'))))

    expect(steps).toEqual([
      { kind: 'min-start', groups: [['{q0}', '∅'], ['{q1,q2,q4,q5}', '{q2,q3,q5}']] },
      {
        kind: 'min-split',
        group: ['{q0}', '∅'],
        into: [['{q0}'], ['∅']],
        symbol: 'a',
        because: { a: '{q0}', aTo: '{q1,q2,q4,q5}', b: '∅', bTo: '∅' },
        groups: [['{q0}'], ['∅'], ['{q1,q2,q4,q5}', '{q2,q3,q5}']],
      },
      { kind: 'min-done', groups: [['{q0}'], ['∅'], ['{q1,q2,q4,q5}', '{q2,q3,q5}']] },
    ])
    expect(groups).toEqual(new Map([['q0', ['{q0}']], ['q1', ['∅']], ['q2', ['{q1,q2,q4,q5}', '{q2,q3,q5}']]]))
    expect(dfa.states.map(s => s.id)).toEqual(['q0', 'q1', 'q2'])
    expect(dfa.acceptStates).toEqual(['q2'])
  })

  it('drops the states nothing leads to first', () => {
    const dfa: DFA = {
      states: [{ id: 'q0' }, { id: 'lost' }, { id: 'q1' }],
      transitions: [
        { from: 'q0', to: 'q1', symbol: 'a' },
        { from: 'q1', to: 'q1', symbol: 'a' },
        { from: 'lost', to: 'q1', symbol: 'a' },
      ],
      startState: 'q0',
      acceptStates: ['q1'],
      alphabet: new Set('a'),
    }
    expect(minimizeSteps(dfa).steps[0]).toEqual({ kind: 'min-unreachable', removed: ['lost'] })
    expect(minimizeSteps(dfa).steps[1]).toEqual({ kind: 'min-start', groups: [['q0'], ['q1']] })
  })

  it('shows a move a drawn DFA is missing as ∅', () => {
    const dfa: DFA = {
      states: [{ id: 's0' }, { id: 's1' }, { id: 's2' }],
      transitions: [
        { from: 's0', to: 's1', symbol: 'a' },
        { from: 's1', to: 's2', symbol: 'a' },
      ],
      startState: 's0',
      acceptStates: ['s0', 's1', 's2'],
      alphabet: new Set('a'),
    }
    const split = minimizeSteps(dfa).steps[1]
    expect(split).toMatchObject({ kind: 'min-split', because: { a: 's0', aTo: 's1', b: 's2', bTo: '∅' } })
    expect(minimizeSteps(dfa).dfa.states).toHaveLength(3)
  })

  it('has a real reason for every split, and ends on the groups of the smallest DFA', () => {
    fc.assert(
      fc.property(regexArb(), ast => {
        const dfa = nfaToDFA(buildNFA(ast), new Set('ab'))
        const { groups, steps } = minimizeSteps(dfa)
        const accepts = (id: string) => dfa.acceptStates.includes(id)

        const [start, ...rest] = steps
        if (start.kind !== 'min-start') throw new Error('nothing is unreachable here')
        for (const group of start.groups) expect(new Set(group.map(accepts)).size).toBe(1)
        expect(start.groups.length).toBeLessThanOrEqual(2)

        let now = start.groups
        for (const step of rest.slice(0, -1)) {
          if (step.kind !== 'min-split') throw new Error(`unexpected ${step.kind}`)
          const { a, aTo, b, bTo } = step.because
          const groupOf = (id: string) => now.findIndex(group => group.includes(id))
          const partOf = (id: string) => step.into.findIndex(part => part.includes(id))

          expect(asSets(now)).toContain(asSets([step.group])[0])
          expect(goesTo(dfa, a, step.symbol)).toBe(aTo)
          expect(goesTo(dfa, b, step.symbol)).toBe(bTo)
          expect(groupOf(aTo)).not.toBe(groupOf(bTo))
          expect(partOf(a)).toBeGreaterThanOrEqual(0)
          expect(partOf(b)).toBeGreaterThanOrEqual(0)
          expect(partOf(a)).not.toBe(partOf(b))

          const others = now.filter(group => !group.some(id => step.group.includes(id)))
          expect(asSets(step.groups)).toEqual(asSets([...others, ...step.into]))
          now = step.groups
        }

        expect(steps[steps.length - 1]).toEqual({ kind: 'min-done', groups: now })
        expect([...groups.values()]).toEqual(now)
      }),
      { seed: 355, numRuns: 200 }
    )
  })

  it('agrees with a brute-force matcher, and no two of its states behave the same', () => {
    const words = allStrings('ab', 6)
    fc.assert(
      fc.property(regexArb(), ast => {
        const { dfa } = minimizeSteps(nfaToDFA(buildNFA(ast), new Set('ab')))
        for (const word of words) expect(simulateDFA(dfa, word).accepted).toBe(matches(ast, word))

        // Two states of an n state DFA that can be told apart at all can be told apart
        // by a string shorter than n.
        const probes = allStrings('ab', Math.min(dfa.states.length, 9) - 1)
        const behaviour = (startState: string) =>
          probes.map(word => (simulateDFA({ ...dfa, startState }, word).accepted ? 1 : 0)).join('')
        expect(new Set(dfa.states.map(s => behaviour(s.id))).size).toBe(dfa.states.length)
      }),
      { seed: 356, numRuns: 150 }
    )
  })
})
