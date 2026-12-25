import { describe, it, expect } from 'vitest'
import { automatonToMarkdown } from './automatonToMarkdown'
import type { Automaton } from '@/core/automata/types'

const machine = (ids: string[], letter?: string): Automaton => ({
  states: ids.map(id => ({ id })),
  transitions: letter === undefined ? [] : [{ from: ids[0], to: ids[1], symbol: letter }],
  startState: ids[0] ?? '',
  acceptStates: ids.slice(1),
  alphabet: new Set(letter === undefined ? [] : [letter]),
})

describe('automatonToMarkdown', () => {
  it('gives the transition table', () => {
    expect(automatonToMarkdown(machine(['q0', 'q1'], 'a'))).toBe(
      ['| State | a |', '| --- | --- |', '| → q0 | q1 |', '| ✓ q1 | ∅ |'].join('\n')
    )
  })

  it.each([
    ['a|b', 'a\\|b'],
    ['q\\0', 'q\\\\0'],
    ['\\|', '\\\\\\|'],
    ['two\r\nlines', 'two lines'],
  ])('keeps %j in one cell', (text, cell) => {
    expect(automatonToMarkdown(machine([text, 'q1'], text)).split('\n')).toEqual([
      `| State | ${cell} |`,
      '| --- | --- |',
      `| → ${cell} | q1 |`,
      '| ✓ q1 | ∅ |',
    ])
  })

  it('is still a table with no letters, and with no states', () => {
    expect(automatonToMarkdown(machine(['q0']))).toBe('| State |\n| --- |\n| → q0 |')
    expect(automatonToMarkdown(machine([]))).toBe('| State |\n| --- |')
  })
})
