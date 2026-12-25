import { build, lettersOf, nameByRow, type Machine } from '@/build/machines'
import { complementDFA } from '@/core/algorithms/complement'
import { productDFA } from '@/core/algorithms/product'
import type { DFA } from '@/core/automata/types'
import { parse } from '@/core/regex/parser'
import { deadState, rowLayout, rowOrder } from '@/map/layout'

export type How = 'both' | 'either' | 'first' | 'one' | 'not'

// All four build the same pairs. They only differ in which ones accept.
const ACCEPTS: Record<Exclude<How, 'not'>, (first: boolean, second: boolean) => boolean> = {
  both: (first, second) => first && second,
  either: (first, second) => first || second,
  first: (first, second) => first && !second,
  one: (first, second) => first !== second,
}

export interface PairMove {
  from: string
  symbol: string
  to: string
  isNew: boolean
  // The moves the two halves take, as indexes into their own machines.
  halves: [number, number]
}

export interface Paired {
  how: Exclude<How, 'not'>
  first: Machine<DFA>
  second: Machine<DFA>
  result: Machine<DFA>
  halves: ReadonlyMap<string, readonly [string, string]>
  // In the order they're found, which is also their order in the result.
  moves: PairMove[]
}

export interface Swapped {
  how: 'not'
  first: Machine<DFA>
  result: Machine<DFA>
  dead: string | null
}

export type Combined = Paired | Swapped

export function lettersIn(text: string): Set<string> {
  return lettersOf(parse(text))
}

// The smallest DFA over these letters, with its states named by where they stand.
export function smallest(text: string, letters: ReadonlySet<string>, numbered = false): Machine<DFA> {
  const { machine, model } = build(text, 'thompson', letters).smallest
  return { machine, model, names: numbered ? new Map(rowOrder(machine).map((id, i) => [id, `${i + 1}`])) : nameByRow(machine) }
}

export function pairUp(first: Machine<DFA>, second: Machine<DFA>, how: Exclude<How, 'not'>): Paired {
  const { dfa } = productDFA(first.machine, second.machine, 'intersection')
  const halves = new Map<string, readonly [string, string]>([[dfa.startState, [first.machine.startState, second.machine.startState]]])
  const move = ({ machine }: Machine<DFA>, from: string, symbol: string) => machine.transitions.findIndex(t => t.from === from && t.symbol === symbol)
  const moves = dfa.transitions.map(({ from, to, symbol }): PairMove => {
    const [a, b] = halves.get(from)!
    const taken: [number, number] = [move(first, a, symbol!), move(second, b, symbol!)]
    const isNew = !halves.has(to)
    if (isNew) halves.set(to, [first.machine.transitions[taken[0]].to, second.machine.transitions[taken[1]].to])
    return { from, symbol: symbol!, to, isNew, halves: taken }
  })
  const accepts = ACCEPTS[how]
  const machine: DFA = {
    ...dfa,
    acceptStates: [...halves].filter(([, [a, b]]) => accepts(first.machine.acceptStates.includes(a), second.machine.acceptStates.includes(b))).map(([id]) => id),
  }
  const names = new Map([...halves].map(([id, [a, b]]) => [id, `${first.names.get(a)}${second.names.get(b)}`]))
  return { how, first, second, result: { machine, model: rowLayout(machine), names }, halves, moves }
}

export function swap(first: Machine<DFA>): Swapped {
  const machine = complementDFA(first.machine).dfa
  // Every state keeps its place, except that a dead one has to be last.
  const dead = deadState(machine)
  const order = rowOrder(first.machine).filter(id => id !== dead)
  return {
    how: 'not', first, dead: deadState(first.machine),
    result: { machine, model: rowLayout(machine, dead === null ? order : [...order, dead]), names: first.names },
  }
}
