import { DFA } from '../automata/types'
import { minimizeSteps } from '../steps/minimizeSteps'

export interface MinimizationResult {
  dfa: DFA
  /** Old state to new state. */
  stateMapping: Map<string, string>
  /** New state to the old states it stands for. */
  mergedStates: Map<string, string[]>
  description: string
}

// The algorithm itself is in steps/minimizeSteps.ts, which also records every split.
export function minimizeDFA(dfa: DFA, useLetterNames: boolean = false): MinimizationResult {
  const { dfa: minimal, groups } = minimizeSteps(dfa, useLetterNames)
  const removed = dfa.states.length - minimal.states.length

  return {
    dfa: minimal,
    stateMapping: new Map([...groups].flatMap(([name, group]) => group.map(old => [old, name] as const))),
    mergedStates: new Map([...groups].map(([name, group]) => [name, [...group].sort()])),
    description:
      removed > 0
        ? `Minimized DFA: ${dfa.states.length} → ${minimal.states.length} states (removed ${removed})`
        : `DFA was already minimal (${minimal.states.length} states)`,
  }
}
