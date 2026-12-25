import { RegexNode } from '../regex/ast'
import { simplify } from '../regex/simplify'
import { NFA, BOUNDS } from '../automata/types'
import { assertWithinBounds } from './bounds'

// NFA to regex by state elimination (Theorem 4.18 in the course notes). The NFA gets a
// new start and a new accept state and its edges become expressions. Then the old states
// go one at a time, and the edges that are left take over what went through them.

// No editor or construction makes ids like these, so they can't meet a real state.
export const GNFA_START = '__gnfa_start__'
export const GNFA_ACCEPT = '__gnfa_accept__'

/** The machine after one state is gone. Step 0 is the machine before the first one goes. */
export interface GnfaSnapshot {
  step: number
  eliminated: string | null
  states: string[]
  edges: Array<{ from: string; to: string; label: RegexNode }>
  note: string
}

export interface NfaToRegexResult {
  regex: RegexNode
  steps: GnfaSnapshot[]
}

// From state, to state, label. No entry means ∅: there's no way across.
type Labels = Map<string, Map<string, RegexNode>>

const LAMBDA: RegexNode = { type: 'empty' }
const EMPTY_SET: RegexNode = { type: 'emptyset' }

function labelOf(labels: Labels, from: string, to: string): RegexNode {
  return labels.get(from)?.get(to) ?? EMPTY_SET
}

// Two edges between the same states become one edge with a union on it.
function addLabel(labels: Labels, from: string, to: string, label: RegexNode): void {
  const merged = simplify({ type: 'union', left: labelOf(labels, from, to), right: label })
  if (merged.type === 'emptyset') return
  if (!labels.has(from)) labels.set(from, new Map())
  labels.get(from)!.set(to, merged)
}

// The state with the fewest ways through it, edges in times edges out. That's how many
// labels get longer when it goes. Taking the states by name can end in an expression a
// hundred times as long.
function cheapest(labels: Labels, waiting: string[]): string {
  const into = new Map<string, number>()
  const outOf = new Map<string, number>()
  for (const [from, targets] of labels) {
    for (const to of targets.keys()) {
      into.set(to, (into.get(to) ?? 0) + 1)
      outOf.set(from, (outOf.get(from) ?? 0) + 1)
    }
  }
  const ways = (q: string) => (into.get(q) ?? 0) * (outOf.get(q) ?? 0)
  return waiting.reduce((best, q) => (ways(q) < ways(best) ? q : best))
}

// q2 before q10.
const byName = new Intl.Collator('en', { numeric: true }).compare

function snapshot(step: number, eliminated: string | null, states: string[], labels: Labels, note: string): GnfaSnapshot {
  const edges = states.flatMap(from =>
    [...(labels.get(from) ?? [])]
      .map(([to, label]) => ({ from, to, label }))
      .sort((a, b) => byName(a.to, b.to))
  )
  return { step, eliminated, states, edges, note }
}

/** An expression for the language of the machine, and the machine after every step. */
export function nfaToRegex(nfa: NFA): NfaToRegexResult {
  const startedAt = performance.now()
  const labels: Labels = new Map()
  addLabel(labels, GNFA_START, nfa.startState, LAMBDA)
  for (const accept of nfa.acceptStates) addLabel(labels, accept, GNFA_ACCEPT, LAMBDA)
  for (const { from, to, symbol } of nfa.transitions) {
    addLabel(labels, from, to, symbol === null ? LAMBDA : { type: 'symbol', value: symbol })
  }

  let waiting = nfa.states.map(s => s.id).sort(byName)
  const wired = 'Initial GNFA: new START and ACCEPT wired with λ-edges'
  const steps = [snapshot(0, null, [GNFA_START, ...waiting, GNFA_ACCEPT], labels, wired)]

  while (waiting.length > 0) {
    const q = cheapest(labels, waiting)
    waiting = waiting.filter(id => id !== q)
    const states = [GNFA_START, ...waiting, GNFA_ACCEPT]

    const loop: RegexNode = { type: 'star', child: labelOf(labels, q, q) }
    for (const from of states.filter(id => labels.get(id)?.has(q))) {
      for (const to of states.filter(id => labels.get(q)?.has(id))) {
        // Labels can grow fourfold with every state that goes.
        assertWithinBounds(states.length, BOUNDS.TIME_BUDGET_MS, startedAt)
        // R_ij + R_iq (R_qq)* R_qj. With no loop on q the star is ∅* = λ.
        const intoLoop: RegexNode = { type: 'concat', left: labelOf(labels, from, q), right: loop }
        addLabel(labels, from, to, { type: 'concat', left: intoLoop, right: labelOf(labels, q, to) })
      }
    }
    labels.delete(q)
    for (const targets of labels.values()) targets.delete(q)
    steps.push(snapshot(steps.length, q, states, labels, `Eliminate ${q}: R_ij + R_iq (R_qq)* R_qj`))
  }

  return { regex: labelOf(labels, GNFA_START, GNFA_ACCEPT), steps }
}
