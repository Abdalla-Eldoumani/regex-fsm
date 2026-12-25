import fc from 'fast-check'
import { NFA, DFA } from '@/core/automata/types'
import { RegexNode } from '@/core/regex/ast'

export function createSimpleNFA(): NFA {
  return {
    states: [{ id: 'q0' }, { id: 'q1' }],
    transitions: [{ from: 'q0', to: 'q1', symbol: 'a' }],
    startState: 'q0',
    acceptStates: ['q1'],
    alphabet: new Set(['a']),
  }
}

export function assertNFAValid(nfa: NFA): void {
  if (!nfa.states.find(s => s.id === nfa.startState)) {
    throw new Error('Start state does not exist')
  }

  nfa.acceptStates.forEach(id => {
    if (!nfa.states.find(s => s.id === id)) {
      throw new Error(`Accept state ${id} does not exist`)
    }
  })

  nfa.transitions.forEach(t => {
    if (!nfa.states.find(s => s.id === t.from)) {
      throw new Error(`Transition from state ${t.from} does not exist`)
    }
    if (!nfa.states.find(s => s.id === t.to)) {
      throw new Error(`Transition to state ${t.to} does not exist`)
    }
  })
}

export function assertDFADeterministic(dfa: DFA): void {
  const stateSymbolPairs = new Set<string>()

  dfa.transitions.forEach(t => {
    const key = `${t.from}:${t.symbol}`
    if (stateSymbolPairs.has(key)) {
      throw new Error(`DFA has multiple transitions from ${t.from} on symbol ${t.symbol}`)
    }
    stateSymbolPairs.add(key)
  })
}

/** Every string over these letters up to maxLength, shortest first. */
export function allStrings(letters: Iterable<string>, maxLength: number): string[] {
  const out = ['']
  // Walks the list it is adding to, so each string is made longer once.
  for (const word of out) {
    if (word.length === maxLength) break
    for (const letter of letters) out.push(word + letter)
  }
  return out
}

/** Random expressions over a and b, with λ and now and then ∅ in them. */
export function regexArb(): fc.Arbitrary<RegexNode> {
  const leaf: fc.Arbitrary<RegexNode> = fc.oneof(
    { weight: 8, arbitrary: fc.constantFrom('a', 'b').map((value): RegexNode => ({ type: 'symbol', value })) },
    { weight: 2, arbitrary: fc.constant<RegexNode>({ type: 'empty' }) },
    { weight: 1, arbitrary: fc.constant<RegexNode>({ type: 'emptyset' }) }
  )
  return fc.letrec<{ node: RegexNode }>(tie => {
    const pair = fc.record({ left: tie('node'), right: tie('node') })
    return {
      node: fc.oneof(
        { maxDepth: 4, depthSize: 'small' },
        leaf,
        pair.map((sides): RegexNode => ({ type: 'concat', ...sides })),
        pair.map((sides): RegexNode => ({ type: 'union', ...sides })),
        tie('node').map((child): RegexNode => ({ type: 'star', child })),
        tie('node').map((child): RegexNode => ({ type: 'plus', child })),
        tie('node').map((child): RegexNode => ({ type: 'optional', child }))
      ),
    }
  }).node
}

// Every place a match that starts at `from` can end.
function ends(node: RegexNode, input: string, from: number): Set<number> {
  switch (node.type) {
    case 'emptyset':
      return new Set()
    case 'empty':
      return new Set([from])
    case 'symbol':
      return new Set(input[from] === node.value ? [from + 1] : [])
    case 'concat':
      return new Set([...ends(node.left, input, from)].flatMap(mid => [...ends(node.right, input, mid)]))
    case 'union':
      return new Set([...ends(node.left, input, from), ...ends(node.right, input, from)])
    case 'optional':
      return new Set([from, ...ends(node.child, input, from)])
    case 'star':
    case 'plus': {
      const reached = new Set(node.type === 'star' ? [from] : ends(node.child, input, from))
      for (const mid of reached) {
        for (const end of ends(node.child, input, mid)) reached.add(end)
      }
      return reached
    }
  }
}

/** Matches the tree straight against the string, with no automaton in between. */
export function matches(ast: RegexNode, input: string): boolean {
  return ends(ast, input, 0).has(input.length)
}
