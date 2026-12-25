import { expect, it } from 'vitest'
import { deadState } from '@/map/layout'

const withLoops = (letters: string[]) => deadState({
  states: [{ id: 'A' }, { id: 'B' }],
  transitions: [{ from: 'A', to: 'B', symbol: 'a' }, ...letters.map(symbol => ({ from: 'B', to: 'B', symbol }))],
  startState: 'A', acceptStates: ['A'], alphabet: new Set(['a', 'b']),
})

it('is a state that every letter comes back to, and never one that is half drawn', () => {
  expect(withLoops(['a', 'b'])).toBe('B')
  expect(withLoops(['a'])).toBeNull()
  expect(withLoops([])).toBeNull()
})
