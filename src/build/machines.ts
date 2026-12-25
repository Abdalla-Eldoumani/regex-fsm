import type { Automaton, DFA, NFA } from '@/core/automata/types'
import type { RegexNode } from '@/core/regex/ast'
import { asuDirectDFA } from '@/core/algorithms/asuDirect'
import { brzozowskiDFA } from '@/core/algorithms/brzozowski'
import { parseWithSpans } from '@/core/regex/parser'
import { letterName, minimizeSteps, type MinimizeStep } from '@/core/steps/minimizeSteps'
import { nfaSteps, type NfaStep } from '@/core/steps/nfaSteps'
import { subsetSteps, type SubsetStep } from '@/core/steps/subsetSteps'
import { regexLayout, rowLayout, rowOrder, type MapModel } from '@/map/layout'

export type Method = 'thompson' | 'asu' | 'brzozowski'

export interface Machine<M extends Automaton = Automaton> {
  machine: M
  model: MapModel
  names: ReadonlyMap<string, string>
}

export type Frame =
  | { stage: 'regex' }
  | { stage: 'nfa'; step: NfaStep; count: number }
  | { stage: 'dfa'; step: SubsetStep | null; count: number }
  | { stage: 'min'; step: MinimizeStep }

export interface Built {
  nfa: Machine<NFA> | null
  dfa: Machine<DFA>
  smallest: Machine<DFA>
  // DFA state to the NFA states it stands for, and smallest state to DFA states.
  sets: ReadonlyMap<string, readonly string[]>
  groups: ReadonlyMap<string, readonly string[]>
  frames: Frame[]
  stops: { label: string; at: number }[]
}

export function nameByRow(machine: DFA): Map<string, string> {
  return new Map(rowOrder(machine).map((id, i) => [id, letterName(i)]))
}

export function build(text: string, method: Method, alphabet: ReadonlySet<string> | null): Built {
  const { ast, spans } = parseWithSpans(text)
  const letters = alphabet ?? lettersOf(ast)
  const frames: Frame[] = [{ stage: 'regex' }]
  const stops = [{ label: 'Regex', at: 0 }]

  let nfa: Built['nfa'] = null
  let dfaMachine: DFA
  let sets: ReadonlyMap<string, readonly string[]> = new Map()

  if (method === 'thompson') {
    const built = nfaSteps(ast, spans)
    const fragments = new Map(built.steps.map(s => [s.node, s]))
    nfa = {
      machine: built.nfa,
      model: regexLayout(ast, built.nfa, fragments),
      names: new Map(built.nfa.states.map(s => [s.id, s.id.replace(/^q/, '')])),
    }
    built.steps.forEach((step, i) => frames.push({ stage: 'nfa', step, count: i + 1 }))
    stops.push({ label: 'NFA', at: frames.length - 1 })
    const subset = subsetSteps(built.nfa, new Set(letters))
    dfaMachine = subset.dfa
    sets = subset.sets
    subset.steps.forEach((step, i) => frames.push({ stage: 'dfa', step, count: i + 1 }))
  } else {
    dfaMachine = (method === 'asu' ? asuDirectDFA(ast, new Set(letters)) : brzozowskiDFA(ast, new Set(letters))).dfa
    frames.push({ stage: 'dfa', step: null, count: Infinity })
  }
  stops.push({ label: 'DFA', at: frames.length - 1 })
  const dfaNames = nameByRow(dfaMachine)

  const { dfa: smallest, groups, steps } = minimizeSteps(dfaMachine)
  steps.forEach(step => frames.push({ stage: 'min', step }))
  stops.push({ label: 'Smallest DFA', at: frames.length - 1 })

  return {
    nfa,
    dfa: { machine: dfaMachine, model: rowLayout(dfaMachine), names: dfaNames },
    smallest: { machine: smallest, model: rowLayout(smallest), names: mergedNames(smallest, groups, dfaNames) },
    sets, groups, frames, stops,
  }
}

// A merged state is called by the names of the states in it, while that still fits.
export function mergedNames(smallest: DFA, groups: ReadonlyMap<string, readonly string[]>, names: ReadonlyMap<string, string>): Map<string, string> {
  return new Map(smallest.states.map(({ id }) => {
    const members = (groups.get(id) ?? []).map(m => names.get(m) ?? m).sort()
    const joined = members.join('')
    return [id, joined.length > 0 && joined.length <= 3 ? joined : members[0] ?? id]
  }))
}

export function lettersOf(node: RegexNode, into = new Set<string>()): Set<string> {
  if (node.type === 'symbol') into.add(node.value)
  if ('left' in node) {
    lettersOf(node.left, into)
    lettersOf(node.right, into)
  }
  if ('child' in node) lettersOf(node.child, into)
  return into
}
