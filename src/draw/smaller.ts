import { mergedNames, type Machine } from '@/build/machines'
import { TooLargeError, type Automaton, type DFA } from '@/core/automata/types'
import { nfaToDFA } from '@/core/algorithms/subset'
import { minimizeSteps } from '@/core/steps/minimizeSteps'
import { drawingOf, type Drawing } from './drawing'
import { kindOf } from './kind'

// The complete DFA for a drawing, or null when it would have too many states to work with.
export function dfaOf(machine: Automaton): DFA | null {
  if (kindOf(machine).is === 'dfa') return machine
  try {
    return nfaToDFA(machine, machine.alphabet)
  } catch (error) {
    if (error instanceof TooLargeError) return null
    throw error
  }
}

export const count = (n: number) => (n === 1 ? '1 state' : `${n} states`)

// The smallest DFA for the same strings, and what changed. Null when it's what is drawn already.
export function smaller({ machine, names }: Machine, dfa: DFA): { drawing: Drawing; said: string } | null {
  const { dfa: smallest, groups } = minimizeSteps(dfa)
  const after = smallest.states.length
  if (dfa !== machine) {
    return { drawing: drawingOf(smallest), said: `Now it’s the smallest DFA for the same strings, with ${count(after)}.` }
  }
  if (after === machine.states.length) return null
  return {
    drawing: drawingOf(smallest, mergedNames(smallest, groups, names)),
    said: `${count(machine.states.length)} became ${after}.`,
  }
}
