import { childrenOf, RegexNode } from '../regex/ast'
import type { Span } from '../regex/parser'
import { createStateIdGenerator } from '../automata/nfa'
import { NFA, Transition } from '../automata/types'

export interface NfaStep {
  kind: 'nfa'
  node: RegexNode
  rule: 'letter' | 'lambda' | 'emptyset' | 'concat' | 'union' | 'star' | 'plus' | 'optional'
  /** Where the node sits in the typed text, when spans were passed in. */
  span?: Span
  addedStates: string[]
  /** Indexes into nfa.transitions. */
  addedTransitions: number[]
  /** The piece built for this node runs from `start` to `accept`. */
  start: string
  accept: string
}

export interface NfaSteps {
  nfa: NFA
  steps: NfaStep[]
}

interface Piece {
  states: string[]
  transitions: Transition[]
  start: string
  accept: string
}

function lambda(from: string, to: string): Transition {
  return { from, to, symbol: null }
}

// Left before right, and every node after what is inside it. A list instead of recursion,
// because a long word nests one level for every letter.
function childrenFirst(ast: RegexNode): RegexNode[] {
  const out: RegexNode[] = []
  const stack = [ast]
  while (stack.length > 0) {
    const node = stack.pop()!
    out.push(node)
    stack.push(...childrenOf(node))
  }
  return out.reverse()
}

/**
 * Thompson's construction. Every node of the expression becomes a piece with one start
 * and one accept state, and gives one step.
 */
export function nfaSteps(ast: RegexNode, spans?: Map<RegexNode, Span>): NfaSteps {
  const newId = createStateIdGenerator()
  const pieces: Piece[] = []
  // What each node added itself, without what is inside it.
  const added: (Piece & { node: RegexNode })[] = []

  for (const node of childrenFirst(ast)) {
    const inside = pieces.splice(pieces.length - childrenOf(node).length)
    const [first, second] = inside

    if (node.type === 'concat') {
      const link = lambda(first.accept, second.start)
      const ends = { start: first.start, accept: second.accept }
      added.push({ node, states: [], transitions: [link], ...ends })
      pieces.push({
        states: [...first.states, ...second.states],
        transitions: [...first.transitions, link, ...second.transitions],
        ...ends,
      })
      continue
    }

    // Every other rule puts a new start s and a new accept state t around its children.
    const s = newId()
    const t = newId()
    let into: Transition[] = []
    let out: Transition[] = []
    switch (node.type) {
      case 'symbol':
        into = [{ from: s, to: t, symbol: node.value }]
        break
      case 'empty':
        into = [lambda(s, t)]
        break
      case 'emptyset':
        break
      case 'union':
        into = [lambda(s, first.start), lambda(s, second.start)]
        out = [lambda(first.accept, t), lambda(second.accept, t)]
        break
      case 'star':
        into = [lambda(s, first.start), lambda(s, t)]
        out = [lambda(first.accept, first.start), lambda(first.accept, t)]
        break
      case 'plus':
        into = [lambda(s, first.start)]
        out = [lambda(first.accept, first.start), lambda(first.accept, t)]
        break
      case 'optional':
        into = [lambda(s, first.start), lambda(s, t)]
        out = [lambda(first.accept, t)]
        break
    }
    added.push({ node, states: [s, t], transitions: [...into, ...out], start: s, accept: t })
    pieces.push({
      states: [s, ...inside.flatMap(piece => piece.states), t],
      transitions: [...into, ...inside.flatMap(piece => piece.transitions), ...out],
      start: s,
      accept: t,
    })
  }

  const [{ states, transitions, start, accept }] = pieces
  const indexOf = new Map(transitions.map((transition, i) => [transition, i]))

  return {
    nfa: {
      states: states.map(id => ({ id })),
      transitions,
      startState: start,
      acceptStates: [accept],
      alphabet: new Set(transitions.flatMap(({ symbol }) => symbol ?? [])),
    },
    steps: added.map(own => ({
      kind: 'nfa',
      node: own.node,
      rule: own.node.type === 'symbol' ? 'letter' : own.node.type === 'empty' ? 'lambda' : own.node.type,
      span: spans?.get(own.node),
      addedStates: own.states,
      addedTransitions: own.transitions.map(transition => indexOf.get(transition)!),
      start: own.start,
      accept: own.accept,
    })),
  }
}
