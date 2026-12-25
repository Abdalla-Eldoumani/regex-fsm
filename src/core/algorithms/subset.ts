import { NFA, DFA } from '../automata/types'
import { subsetSteps } from '../steps/subsetSteps'

// The construction itself is in steps/subsetSteps.ts, which also records every step.
export function nfaToDFA(nfa: NFA, customAlphabet?: Set<string>): DFA {
  return subsetSteps(nfa, customAlphabet).dfa
}

export interface SubsetCorrespondence {
  dfa: DFA
  /** The NFA states each DFA state stands for. ∅ stands for none. */
  nfaStateSets: Map<string, string[]>
}

export function nfaToDFAWithCorrespondence(nfa: NFA, customAlphabet?: Set<string>): SubsetCorrespondence {
  const { dfa, sets } = subsetSteps(nfa, customAlphabet)
  return { dfa, nfaStateSets: sets }
}
