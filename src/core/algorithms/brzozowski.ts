import { RegexNode } from '../regex/ast'
import { DFA, State, Transition } from '../automata/types'
import { assertWithinBounds, BOUNDS } from './bounds'

export interface BrzozowskiResult {
  dfa: DFA
  stateExpressions: Map<string, RegexNode>
  derivatives: Array<{
    fromState: string
    symbol: string
    derivative: RegexNode
    simplified: RegexNode
    toState: string
  }>
  description: string
}

function nullable(r: RegexNode): boolean {
  switch (r.type) {
    case 'empty': return true
    case 'emptyset': return false
    case 'symbol': return false
    case 'concat': return nullable(r.left) && nullable(r.right)
    case 'union': return nullable(r.left) || nullable(r.right)
    case 'star': return true
    case 'plus': return nullable(r.child)
    case 'optional': return true
  }
}

function derivative(r: RegexNode, a: string): RegexNode {
  switch (r.type) {
    case 'empty':
    case 'emptyset':
      return { type: 'emptyset' }
    case 'symbol':
      return { type: r.value === a ? 'empty' : 'emptyset' }
    case 'concat': {
      // D_a(LR) = D_a(L)R, and D_a(R) as well when L can be empty.
      const dLeft: RegexNode = { type: 'concat', left: derivative(r.left, a), right: r.right }
      if (nullable(r.left)) {
        return { type: 'union', left: dLeft, right: derivative(r.right, a) }
      }
      return dLeft
    }
    case 'union':
      return { type: 'union', left: derivative(r.left, a), right: derivative(r.right, a) }
    case 'star':
      return { type: 'concat', left: derivative(r.child, a), right: r }
    case 'plus':
      return { type: 'concat', left: derivative(r.child, a), right: { type: 'star', child: r.child } }
    case 'optional':
      return derivative(r.child, a)
  }
}

function simplify(r: RegexNode): RegexNode {
  switch (r.type) {
    case 'empty':
    case 'emptyset':
    case 'symbol':
      return r

    case 'concat': {
      const left = simplify(r.left)
      const right = simplify(r.right)
      if (left.type === 'emptyset' || right.type === 'emptyset') return { type: 'emptyset' }
      if (left.type === 'empty') return right
      if (right.type === 'empty') return left
      return { type: 'concat', left, right }
    }

    case 'union': {
      // An expression has finitely many derivatives only when unions that differ in
      // order, grouping or repeats count as the same one. So: flat, no repeats, sorted.
      const terms = new Map<string, RegexNode>()
      const collect = (node: RegexNode) => {
        if (node.type === 'union') {
          collect(node.left)
          collect(node.right)
        } else if (node.type !== 'emptyset') {
          terms.set(toCanonical(node), node)
        }
      }
      collect(simplify(r.left))
      collect(simplify(r.right))
      if (terms.size === 0) return { type: 'emptyset' }
      return [...terms.keys()]
        .sort()
        .map(key => terms.get(key)!)
        .reduce((left, right) => ({ type: 'union', left, right }))
    }

    case 'star': {
      const child = simplify(r.child)
      if (child.type === 'emptyset' || child.type === 'empty') return { type: 'empty' }
      if (child.type === 'star') return child
      return { type: 'star', child }
    }

    case 'plus': {
      const child = simplify(r.child)
      if (child.type === 'emptyset' || child.type === 'empty') return child
      return { type: 'plus', child }
    }

    case 'optional': {
      const child = simplify(r.child)
      if (child.type === 'emptyset' || child.type === 'empty') return { type: 'empty' }
      return { type: 'optional', child }
    }
  }
}

// Two expressions get the same key only when they are the same tree.
function toCanonical(r: RegexNode): string {
  switch (r.type) {
    case 'empty': return 'λ'
    case 'emptyset': return '∅'
    case 'symbol': return /[a-zA-Z0-9]/.test(r.value) ? r.value : `\\${r.value}`
    case 'concat': return `(${toCanonical(r.left)}.${toCanonical(r.right)})`
    case 'union': return `(${toCanonical(r.left)}|${toCanonical(r.right)})`
    case 'star': return `(${toCanonical(r.child)})*`
    case 'plus': return `(${toCanonical(r.child)})+`
    case 'optional': return `(${toCanonical(r.child)})?`
  }
}

// Every state is an expression: what is left to match after the letters read so far.
export function brzozowskiDFA(ast: RegexNode, alphabet: Set<string>): BrzozowskiResult {
  const startExpr = simplify(ast)
  const startKey = toCanonical(startExpr)

  const stateExpressions = new Map<string, RegexNode>()
  const stateNames = new Map<string, string>()
  let stateCounter = 0

  function getStateName(key: string): string {
    if (!stateNames.has(key)) {
      stateNames.set(key, `q${stateCounter++}`)
    }
    return stateNames.get(key)!
  }

  stateExpressions.set(startKey, startExpr)
  const startStateName = getStateName(startKey)

  const worklist: string[] = [startKey]
  const dfaTransitions: Transition[] = []
  const derivativeLog: BrzozowskiResult['derivatives'] = []
  const TRAP_STATE = '∅'
  let trapNeeded = false
  const startedAt = performance.now()

  while (worklist.length > 0) {
    assertWithinBounds(stateExpressions.size, BOUNDS.TIME_BUDGET_MS, startedAt)
    const currentKey = worklist.pop()!
    const currentExpr = stateExpressions.get(currentKey)!
    const currentName = getStateName(currentKey)

    for (const symbol of alphabet) {
      const rawDeriv = derivative(currentExpr, symbol)
      const simplified = simplify(rawDeriv)
      const targetKey = toCanonical(simplified)

      let toState: string
      if (simplified.type === 'emptyset') {
        trapNeeded = true
        toState = TRAP_STATE
      } else {
        if (!stateExpressions.has(targetKey)) {
          stateExpressions.set(targetKey, simplified)
          worklist.push(targetKey)
        }
        toState = getStateName(targetKey)
      }

      dfaTransitions.push({ from: currentName, to: toState, symbol })
      derivativeLog.push({ fromState: currentName, symbol, derivative: rawDeriv, simplified, toState })
    }
  }

  const states: State[] = Array.from(stateNames.values()).map(id => ({ id }))

  const acceptStates: string[] = []
  for (const [key, expr] of stateExpressions) {
    if (nullable(expr)) {
      acceptStates.push(getStateName(key))
    }
  }

  if (trapNeeded) {
    states.push({ id: TRAP_STATE })
    for (const symbol of alphabet) {
      dfaTransitions.push({
        from: TRAP_STATE,
        to: TRAP_STATE,
        symbol,
      })
    }
  }

  const dfa: DFA = {
    states,
    transitions: dfaTransitions,
    startState: startStateName,
    acceptStates,
    alphabet: new Set(alphabet),
  }

  const namedExpressions = new Map<string, RegexNode>()
  for (const [key, expr] of stateExpressions) {
    namedExpressions.set(getStateName(key), expr)
  }

  return {
    dfa,
    stateExpressions: namedExpressions,
    derivatives: derivativeLog,
    description: `Brzozowski derivative construction: ${states.length} DFA states, ${derivativeLog.length} derivatives computed`,
  }
}
