import type { Automaton } from '@/core/automata/types'
import type { RegexNode } from '@/core/regex/ast'
import { rowOrder } from '@/map/layout'
import { formatRegex } from '@/notation/format'

// State elimination in an order the student picks. The engine's own nfaToRegex always
// chooses the order itself, so the rounds are worked out here.

export const START = '→start'
export const END = 'end→'

// Past this many states the regex can run to thousands of letters.
export const MOST = 8

export interface Label {
  from: string
  to: string
  regex: RegexNode
}

// From one neighbour to another through the state that's leaving.
export interface Way {
  from: string
  to: string
  into: RegexNode
  loop: RegexNode | null
  out: RegexNode
  // What already went straight from one to the other.
  had: RegexNode | null
  now: RegexNode
}

export interface Round {
  state: string
  ways: Way[]
  // Every label once the state is gone.
  after: Label[]
}

export interface TakenOut {
  before: Label[]
  rounds: Round[]
  answer: RegexNode
}

const LAMBDA: RegexNode = { type: 'empty' }

// The states on some way from the start to an accepting state. The rest never matter.
export function useful(machine: Automaton): Set<string> {
  const reach = (from: string[], near: 'from' | 'to', far: 'from' | 'to') => {
    const seen = new Set(from)
    // A Set hands out what's added while it's being walked.
    for (const id of seen) for (const t of machine.transitions) if (t[near] === id) seen.add(t[far])
    return seen
  }
  const ends = reach(machine.acceptStates, 'to', 'from')
  return new Set([...reach([machine.startState], 'from', 'to')].filter(id => ends.has(id)))
}

// Joined from the left, abc prints without brackets.
function then(left: RegexNode, right: RegexNode): RegexNode {
  if (left.type === 'empty') return right
  if (right.type === 'empty') return left
  return right.type === 'concat' ? { type: 'concat', left: then(left, right.left), right: right.right } : { type: 'concat', left, right }
}

function either(left: RegexNode, right: RegexNode): RegexNode {
  const terms = (node: RegexNode): RegexNode[] => (node.type === 'union' ? [...terms(node.left), ...terms(node.right)] : [node])
  const text = (node: RegexNode) => formatRegex(node, 'course')
  const seen = new Set(terms(left).map(text))
  return terms(right).filter(term => !seen.has(text(term))).reduce((all, term): RegexNode => ({ type: 'union', left: all, right: term }), left)
}

const anyNumberOf = (loop: RegexNode | null): RegexNode =>
  loop === null || loop.type === 'empty' ? LAMBDA : loop.type === 'star' ? loop : { type: 'star', child: loop }

// Expects at least one state in the order, and only states that lead somewhere.
export function takeOut(machine: Automaton, order: readonly string[]): TakenOut {
  const row = new Map([START, ...rowOrder(machine), END].map((id, i) => [id, i]))
  const labels = new Map<string, Label>()
  const straight = (from: string, to: string) => labels.get(`${from}\n${to}`)?.regex ?? null
  const add = (from: string, to: string, regex: RegexNode) => {
    const had = straight(from, to)
    labels.set(`${from}\n${to}`, { from, to, regex: had ? either(had, regex) : regex })
  }
  const all = () => [...labels.values()].sort((a, b) => row.get(a.from)! - row.get(b.from)! || row.get(a.to)! - row.get(b.to)!)

  const matters = new Set(order)
  add(START, machine.startState, LAMBDA)
  for (const id of machine.acceptStates) if (matters.has(id)) add(id, END, LAMBDA)
  for (const { from, to, symbol } of [...machine.transitions].sort((a, b) => (a.symbol ?? '').localeCompare(b.symbol ?? ''))) {
    if (matters.has(from) && matters.has(to)) add(from, to, symbol === null ? LAMBDA : { type: 'symbol', value: symbol })
  }

  const before = all()
  const rounds = order.map((state): Round => {
    const loop = straight(state, state)
    const touching = all().filter(l => (l.from === state) !== (l.to === state))
    const ways = touching.filter(l => l.to === state).flatMap(a => touching.filter(l => l.from === state).map((b): Way => {
      const had = straight(a.from, b.to)
      add(a.from, b.to, then(then(a.regex, anyNumberOf(loop)), b.regex))
      return { from: a.from, to: b.to, into: a.regex, loop, out: b.regex, had, now: straight(a.from, b.to)! }
    }))
    for (const { from, to } of [...touching, { from: state, to: state }]) labels.delete(`${from}\n${to}`)
    return { state, ways, after: all() }
  })
  return { before, rounds, answer: straight(START, END)! }
}

export function letters(node: RegexNode): number {
  if (node.type === 'symbol') return 1
  if ('left' in node) return letters(node.left) + letters(node.right)
  return 'child' in node ? letters(node.child) : 0
}

interface Tried {
  order: string[]
  letters: number
}

// Tries every order. With six states that's already 720 of them.
export function extremes(machine: Automaton, states: readonly string[]): { shortest: Tried; longest: Tried } | null {
  if (states.length < 2 || states.length > 5) return null
  const orders = (rest: readonly string[]): string[][] => (rest.length === 0 ? [[]] : rest.flatMap(id => orders(rest.filter(other => other !== id)).map(more => [id, ...more])))
  const tried = orders(states).map((order): Tried => ({ order, letters: letters(takeOut(machine, order).answer) }))
  return {
    shortest: tried.reduce((best, t) => (t.letters < best.letters ? t : best)),
    longest: tried.reduce((worst, t) => (t.letters > worst.letters ? t : worst)),
  }
}
