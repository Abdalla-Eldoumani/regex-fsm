import type { Automaton } from '@/core/automata/types'
import { lambdaClosure } from '@/core/algorithms/lambda'

export interface Moment {
  // Where the machine could be before the next letter.
  here: string[]
  // The moves that brought it here.
  used: number[]
}

export interface Run {
  moments: Moment[]
  accepted: boolean
}

// Follows every possible run at once. On a DFA there is always exactly one.
export function runString(machine: Automaton, text: string): Run {
  const accepts = new Set(machine.acceptStates)
  let here = lambdaClosure(machine, [machine.startState])
  const moments: Moment[] = [{ here: [...here], used: [] }]
  for (const letter of text) {
    const used: number[] = []
    const moved = new Set<string>()
    machine.transitions.forEach((t, i) => {
      if (t.symbol !== letter || !here.has(t.from)) return
      used.push(i)
      moved.add(t.to)
    })
    here = lambdaClosure(machine, [...moved])
    moments.push({ here: [...here], used })
  }
  return { moments, accepted: [...here].some(id => accepts.has(id)) }
}
