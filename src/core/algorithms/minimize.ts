import { DFA, State, Transition } from '../automata/types'
import { letterName, minimizeSteps } from '../steps/minimizeSteps'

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

export function renameDFAStates(dfa: DFA, useLetterNames: boolean = false): MinimizationResult {
  const stateMapping = new Map<string, string>()
  const mergedStates = new Map<string, string[]>()

  const sortedStates = [...dfa.states].sort((a, b) => {
    if (a.id === dfa.startState) return -1
    if (b.id === dfa.startState) return 1
    if (a.id === '∅') return 1
    if (b.id === '∅') return -1
    return a.id.localeCompare(b.id)
  })

  sortedStates.forEach((state, index) => {
    const newName = state.id === '∅'
      ? '∅'
      : (useLetterNames ? letterName(index) : `q${index}`)
    stateMapping.set(state.id, newName)
    mergedStates.set(newName, [state.id])
  })

  const newStates: State[] = sortedStates.map(s => ({
    id: stateMapping.get(s.id)!,
    label: stateMapping.get(s.id)!
  }))

  const newTransitions: Transition[] = dfa.transitions.map(t => ({
    from: stateMapping.get(t.from)!,
    to: stateMapping.get(t.to)!,
    symbol: t.symbol
  }))

  const renamedDFA: DFA = {
    states: newStates,
    transitions: newTransitions,
    startState: stateMapping.get(dfa.startState)!,
    acceptStates: dfa.acceptStates.map(s => stateMapping.get(s)!),
    alphabet: dfa.alphabet
  }

  return {
    dfa: renamedDFA,
    stateMapping,
    mergedStates,
    description: `Renamed ${dfa.states.length} states`
  }
}
