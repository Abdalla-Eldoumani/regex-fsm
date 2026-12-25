import { describe, it, expect } from 'vitest'
import { parse } from '@/core/regex/parser'
import { buildNFA } from '@/core/algorithms/thompson'
import { nfaToDFA } from '@/core/algorithms/subset'
import { simulateDFA } from '@/core/algorithms/simulate'
import { completeDFA, complementDFA } from '@/core/algorithms/complement'
import { productDFA } from '@/core/algorithms/product'
import { validateDFA } from '@/core/automata/dfa'
import { DFA } from '@/core/automata/types'
import { allStrings } from '../../utils'

const AB = new Set('ab')
const WORDS = allStrings('ab', 6)
const build = (regex: string) => nfaToDFA(buildNFA(parse(regex)))
const accepts = (dfa: DFA) => WORDS.filter(word => simulateDFA(dfa, word).accepted)

// Each state once, and exactly one move from it on every letter.
function expectFullTable(dfa: DFA) {
  validateDFA(dfa)
  expect(new Set(dfa.states.map(s => s.id)).size).toBe(dfa.states.length)
  expect(dfa.transitions).toHaveLength(dfa.states.length * dfa.alphabet.size)
}

// Only the string a, with three moves missing.
const drawn: DFA = {
  states: [{ id: 'q0' }, { id: 'q1' }],
  transitions: [{ from: 'q0', to: 'q1', symbol: 'a' }],
  startState: 'q0',
  acceptStates: ['q1'],
  alphabet: AB,
}

describe('completeDFA', () => {
  it('gives a DFA with nothing missing back as it is', () => {
    const dfa = build('a')
    expect(completeDFA(dfa)).toEqual({ dfa, trapAdded: false, addedEdges: [] })
    const once = completeDFA(drawn).dfa
    expect(completeDFA(once).dfa).toBe(once)
  })

  it('sends every missing move to a trap', () => {
    const before = structuredClone(drawn)
    const { dfa, trapAdded, addedEdges } = completeDFA(drawn)
    expect(trapAdded).toBe(true)
    expect(addedEdges).toEqual([
      { from: 'q0', to: '∅', symbol: 'b' },
      { from: 'q1', to: '∅', symbol: 'a' },
      { from: 'q1', to: '∅', symbol: 'b' },
    ])
    expectFullTable(dfa)
    expect(dfa.acceptStates).toEqual(['q1'])
    expect(accepts(dfa)).toEqual(['a'])
    expect(drawn).toEqual(before)
  })

  it('uses the trap that is already there for the letters of a larger alphabet', () => {
    const { dfa, trapAdded } = completeDFA(build('a'), AB)
    expect(trapAdded).toBe(false)
    expect(dfa.states.map(s => s.id)).toEqual(['{q0}', '{q1}', '∅'])
    expectFullTable(dfa)
    expect(accepts(dfa)).toEqual(['a'])
  })

  it('makes a new trap when ∅ accepts, as it does after a complement', () => {
    const notA = complementDFA(build('a')).dfa
    const { dfa, trapAdded } = completeDFA(notA, AB)
    expect(trapAdded).toBe(true)
    expectFullTable(dfa)
    expect(accepts(dfa)).toEqual(['', 'aa', 'aaa', 'aaaa', 'aaaaa', 'aaaaaa'])
    expect(accepts(productDFA(notA, build('(a+b)*'), 'intersection').dfa)).toEqual(accepts(dfa))
  })
})

describe('complementDFA', () => {
  it('completes first and then swaps accepting and not accepting', () => {
    const { dfa, steps } = complementDFA(drawn)
    expect(steps.map(s => [s.stage, s.addedTrap, s.dfa.acceptStates])).toEqual([
      ['original', undefined, ['q1']],
      ['completed', true, ['q1']],
      ['flipped', undefined, ['∅', 'q0']],
    ])
    expect(steps[2].dfa).toBe(dfa)
    // ab runs out of moves in the drawing, so the complement has to take it.
    expect(accepts(dfa)).toEqual(WORDS.filter(word => word !== 'a'))
  })

  it.each(['(a+b)*a(a+b)*', '(a+b)*abb', 'a', 'λ', 'λ?', '∅', 'a*'])('takes every other string over a, b for %s', regex => {
    const source = build(regex)
    const { dfa } = complementDFA(source, AB)
    expectFullTable(dfa)
    expect(accepts(dfa)).toEqual(WORDS.filter(word => !accepts(source).includes(word)))
  })
})
