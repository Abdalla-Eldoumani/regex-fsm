import { childrenOf, RegexNode } from '../regex/ast'
import { NFA } from '../automata/types'
import { nfaSteps } from '../steps/nfaSteps'

// The construction itself is in steps/nfaSteps.ts, which also records how it got there.
export function buildNFA(ast: RegexNode): NFA {
  return nfaSteps(ast).nfa
}

export interface ThompsonCorrespondence {
  nfa: NFA
  /** The piece for every node, by its place in the tree: n0 is the root, then left before right. */
  fragments: Map<string, { stateIds: string[]; start: string; accept: string }>
}

export function buildNFAWithCorrespondence(ast: RegexNode): ThompsonCorrespondence {
  const { nfa, steps } = nfaSteps(ast)
  const fragments: ThompsonCorrespondence['fragments'] = new Map()
  let nodes = 0
  let done = 0

  // Steps come children first, so a node's own step is the next one once its children are done.
  function walk(node: RegexNode): string[] {
    const id = `n${nodes++}`
    const inside = childrenOf(node).flatMap(walk)
    const { addedStates, start, accept } = steps[done++]
    const stateIds = [...addedStates, ...inside]
    fragments.set(id, { stateIds, start, accept })
    return stateIds
  }

  walk(ast)
  return { nfa, fragments }
}
