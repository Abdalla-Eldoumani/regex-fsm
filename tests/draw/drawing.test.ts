import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { equivalence } from '@/core/algorithms/equivalence'
import { nfaToDFA } from '@/core/algorithms/subset'
import type { Automaton } from '@/core/automata/types'
import { begin, cellText, drawingOf, edit, empty, machineOf, type Action, type Editing } from '@/draw/drawing'

const from = (actions: Action[], first = begin(empty(['a', 'b']))): Editing => actions.reduce(edit, first)
const type = (id: string, symbol: string | null, text: string): Action => ({ type: 'cell', id, symbol, text })
const names = (e: Editing) => e.now.states.map(s => s.name)

describe('typing in the table', () => {
  it('keeps a name that no state has, and finds the state once it is added', () => {
    const typed = from([type('s0', 'a', 'A, B')])
    expect(cellText(typed.now, 's0', 'a')).toBe('A, B')
    expect(machineOf(typed.now).transitions).toEqual([{ from: 's0', to: 's0', symbol: 'a' }])

    const added = edit(typed, { type: 'add' })
    expect(machineOf(added.now).transitions).toEqual([
      { from: 's0', to: 's0', symbol: 'a' },
      { from: 's0', to: 's1', symbol: 'a' },
    ])
  })

  it('takes a set the way it is written on paper, in either case', () => {
    const e = from([{ type: 'add' }, type('s0', 'a', '{a, b}')])
    expect(cellText(e.now, 's0', 'a')).toBe('A, B')
  })

  it('follows a state through a new name, and refuses a name that is taken', () => {
    const e = from([{ type: 'add' }, type('s0', 'a', 'B'), { type: 'name', id: 's1', text: 'odd' }])
    expect(cellText(e.now, 's0', 'a')).toBe('odd')
    expect(names(edit(e, { type: 'name', id: 's1', text: 'A' }))).toEqual(['A', 'odd'])
  })

  it('leaves out of the alphabet what a regex could not read as a letter', () => {
    expect(from([{ type: 'letters', text: 'b, a+\\😀' }]).now.letters).toEqual(['a', 'b'])
  })

  it('gives a letter its moves back when the alphabet is typed again', () => {
    const drawn = from([type('s0', 'a', 'A'), type('s0', 'b', 'A')])
    const retyped = from([{ type: 'letters', text: 'a' }, { type: 'letters', text: '' }, { type: 'letters', text: 'a, b' }], drawn)
    expect(machineOf(retyped.now).transitions).toHaveLength(2)

    const without = from([{ type: 'letters', text: 'a' }, { type: 'leave' }, { type: 'letters', text: 'ab' }], drawn)
    expect(machineOf(without.now).transitions).toEqual([{ from: 's0', to: 's0', symbol: 'a' }])
  })
})

describe('undo', () => {
  it('takes back everything typed in one field at once', () => {
    const e = from([{ type: 'add' }, type('s0', 'a', 'A'), type('s0', 'a', 'A,'), type('s0', 'a', 'A, B'), { type: 'leave' }])
    const before = edit(e, { type: 'undo' })
    expect(cellText(before.now, 's0', 'a')).toBe('')
    expect(names(before)).toEqual(['A', 'B'])
    expect(cellText(edit(before, { type: 'redo' }).now, 's0', 'a')).toBe('A, B')
  })

  it('takes back a name even when the first letters typed were refused', () => {
    const e = from([{ type: 'add' }, { type: 'accept', id: 's0' }, { type: 'name', id: 's1', text: 'A' }, { type: 'name', id: 's1', text: 'A1' }])
    expect(names(e)).toEqual(['A', 'A1'])
    const before = edit(e, { type: 'undo' })
    expect(names(before)).toEqual(['A', 'B'])
    expect(before.now.accept).toEqual(['s0'])
  })
})

describe('removing a state', () => {
  it('takes its moves with it and starts somewhere else', () => {
    const e = from([{ type: 'add' }, type('s0', 'a', 'B'), type('s1', 'a', 'A, B'), { type: 'remove', id: 's0' }])
    expect(e.now.start).toBe('s1')
    expect(machineOf(e.now).transitions).toEqual([{ from: 's1', to: 's1', symbol: 'a' }])
  })

  it('leaves the last one, because a machine has to start somewhere', () => {
    expect(names(from([{ type: 'remove', id: 's0' }]))).toEqual(['A'])
  })
})

describe('any edits in any order', () => {
  const id = fc.constantFrom('s0', 's1', 's2', 's3')
  const symbol = fc.constantFrom('a', 'b', null)
  const action: fc.Arbitrary<Action> = fc.oneof(
    fc.constantFrom<Action>({ type: 'add' }, { type: 'lambda' }, { type: 'leave' }, { type: 'undo' }, { type: 'redo' }, { type: 'let go' }),
    fc.record({ type: fc.constantFrom('remove' as const, 'start' as const, 'accept' as const, 'pick' as const), id }),
    fc.record({ type: fc.constant('cell' as const), id, symbol, text: fc.constantFrom('', 'A', 'B, C', 'Q', 'a b') }),
    fc.record({ type: fc.constant('name' as const), id, text: fc.constantFrom('', 'A', 'Q', 'x, y', 'longer than fits') }),
    fc.record({ type: fc.constant('letters' as const), text: fc.constantFrom('', 'a', 'ab', 'b(') })
  )

  // What the page can send: only states that are there, and letters only between two picked ones.
  const possible = (e: Editing, a: Action) => !('id' in a) || e.now.states.some(s => s.id === a.id)

  it('leave one start that exists, and moves between states that exist', () => {
    fc.assert(fc.property(fc.array(action, { maxLength: 40 }), symbol, (actions, letter) => {
      let e = begin(empty(['a', 'b']))
      for (const a of actions) {
        if (possible(e, a)) e = edit(e, a)
        if (e.picked.length === 2) e = edit(e, { type: 'toggle', symbol: letter })
        const machine = machineOf(e.now)
        const ids = machine.states.map(s => s.id)
        expect(new Set(ids).size).toBe(ids.length)
        expect(new Set(names(e)).size).toBe(ids.length)
        expect(ids).toContain(machine.startState)
        for (const accepting of machine.acceptStates) expect(ids).toContain(accepting)
        for (const t of machine.transitions) expect([ids.includes(t.from), ids.includes(t.to)]).toEqual([true, true])
        for (const picked of e.picked) expect(ids).toContain(picked)
      }
    }), { seed: 0xed170, numRuns: 300 })
  })
})

describe('opening a machine', () => {
  const machine: Automaton = {
    states: [{ id: 'end' }, { id: 'q0' }, { id: 'q1' }],
    transitions: [
      { from: 'q0', to: 'q1', symbol: 'a' }, { from: 'q0', to: 'q1', symbol: 'a' },
      { from: 'q0', to: 'q0', symbol: 'b' }, { from: 'q1', to: 'end', symbol: null },
    ],
    startState: 'q0', acceptStates: ['end'], alphabet: new Set(['a', 'b']),
  }

  it('keeps the language and drops a move that is there twice', () => {
    const drawn = machineOf(drawingOf(machine))
    expect(drawn.transitions).toHaveLength(3)
    expect(equivalence(nfaToDFA(drawn), nfaToDFA(machine))).toEqual({ equivalent: true })
  })

  it('uses the names it is given only when all of them fit on the map', () => {
    const called = (list: [string, string][]) => drawingOf(machine, new Map(list)).states.map(s => s.name)
    expect(called([['q0', 'go'], ['q1', 'x'], ['end', 'yes']])).toEqual(['yes', 'go', 'x'])
    expect(called([['q0', 'go'], ['q1', 'go'], ['end', 'yes']])).toEqual(['A', 'B', 'C'])
    expect(called([['q0', 'go'], ['q1', 'x, y'], ['end', 'yes']])).toEqual(['A', 'B', 'C'])
  })
})
