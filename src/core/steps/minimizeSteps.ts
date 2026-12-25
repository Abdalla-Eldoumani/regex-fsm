import { DFA, Transition } from '../automata/types'

export type MinimizeStep =
  | { kind: 'min-unreachable'; removed: string[] }
  | { kind: 'min-start'; groups: string[][] }
  | {
      kind: 'min-split'
      group: string[]
      into: string[][]
      symbol: string
      /**
       * On `symbol`, a goes to aTo and b goes to bTo, and those two were already apart.
       * A missing move shows up as ∅.
       */
      because: { a: string; aTo: string; b: string; bTo: string }
      /** All the groups after this split. */
      groups: string[][]
    }
  | { kind: 'min-done'; groups: string[][] }

export interface MinimizeSteps {
  dfa: DFA
  /** The states each state of the smallest DFA stands for. */
  groups: Map<string, string[]>
  steps: MinimizeStep[]
}

function reachableFrom(dfa: DFA): Set<string> {
  const reachable = new Set([dfa.startState])
  // A Set hands out members that were added while it is being walked.
  for (const state of reachable) {
    for (const t of dfa.transitions) {
      if (t.from === state) reachable.add(t.to)
    }
  }
  return reachable
}

/** A, B, ..., Z, AA, AB, ... */
export function letterName(index: number): string {
  const last = String.fromCharCode(65 + (index % 26))
  return index < 26 ? last : letterName(Math.floor(index / 26) - 1) + last
}

/**
 * Moore's algorithm. Start with accepting states apart from the rest, and split a group
 * whenever a letter takes two of its states to different groups, until nothing splits.
 */
export function minimizeSteps(dfa: DFA, useLetterNames = false): MinimizeSteps {
  const steps: MinimizeStep[] = []
  const reachable = reachableFrom(dfa)
  const states = dfa.states.map(s => s.id).filter(id => reachable.has(id))
  const removed = dfa.states.map(s => s.id).filter(id => !reachable.has(id))
  if (removed.length > 0) steps.push({ kind: 'min-unreachable', removed })

  if (!states.includes(dfa.startState)) {
    return { dfa: { ...dfa, states: [], transitions: [], acceptStates: [] }, groups: new Map(), steps }
  }

  const targets = new Map(dfa.transitions.map(t => [`${t.from},${t.symbol}`, t.to]))
  const target = (state: string, symbol: string) => targets.get(`${state},${symbol}`)
  const letters = [...dfa.alphabet].sort()
  const rank = new Map(states.map((id, i) => [id, i]))
  const byFirstState = (p: string[], q: string[]) => rank.get(p[0])! - rank.get(q[0])!

  const accepting = new Set(dfa.acceptStates)
  let groups = [states.filter(id => !accepting.has(id)), states.filter(id => accepting.has(id))]
    .filter(group => group.length > 0)
  steps.push({ kind: 'min-start', groups })

  // One pass is one round of the algorithm. All of it compares against the groups the
  // round started with, so the order the letters are tried in doesn't change the result.
  for (let changed = true; changed; ) {
    changed = false
    const before = groups
    const groupOf = new Map(before.flatMap((group, i) => group.map(id => [id, i] as const)))
    const done: string[][] = []

    before.forEach((group, i) => {
      let parts = [group]
      for (const symbol of letters) {
        for (const part of parts) {
          // Keyed by the group the letter leads to, or by undefined for a state that
          // has no move on it. That happens in a DFA somebody drew.
          const split = new Map<number | undefined, string[]>()
          for (const id of part) {
            const to = target(id, symbol)
            const key = to === undefined ? undefined : groupOf.get(to)
            split.set(key, [...(split.get(key) ?? []), id])
          }
          if (split.size === 1) continue

          changed = true
          const into = [...split.values()]
          const [[a], [b]] = into
          // Groups stay in the order of their first state, and they're named in that order.
          parts = [...parts.filter(other => other !== part), ...into].sort(byFirstState)
          steps.push({
            kind: 'min-split',
            group: part,
            into,
            symbol,
            because: { a, aTo: target(a, symbol) ?? '∅', b, bTo: target(b, symbol) ?? '∅' },
            groups: [...done, ...parts, ...before.slice(i + 1)],
          })
        }
      }
      done.push(...parts)
    })
    groups = done
  }
  steps.push({ kind: 'min-done', groups })

  const names = groups.map((_, i) => (useLetterNames ? letterName(i) : `q${i}`))
  const nameOf = new Map(groups.flatMap((group, i) => group.map(id => [id, names[i]] as const)))
  const startState = nameOf.get(dfa.startState)!

  const transitions = new Map<string, Transition>()
  for (const t of dfa.transitions) {
    const from = nameOf.get(t.from)
    const to = nameOf.get(t.to)
    if (from && to) transitions.set(`${from},${t.symbol},${to}`, { from, to, symbol: t.symbol })
  }

  return {
    dfa: {
      states: [startState, ...names.filter(name => name !== startState).sort((x, y) => x.localeCompare(y))]
        .map(id => ({ id, label: id })),
      transitions: [...transitions.values()],
      startState,
      acceptStates: [...new Set(dfa.acceptStates.flatMap(id => nameOf.get(id) ?? []))],
      alphabet: dfa.alphabet,
    },
    groups: new Map(names.map((name, i) => [name, groups[i]])),
    steps,
  }
}
