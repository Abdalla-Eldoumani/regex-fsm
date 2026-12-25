import type { Automaton } from '@/core/automata/types'
import { SHARE_VERSION, type AutomatonShareDoc, type ShareState } from '@/share/shareCodec'
import { named } from '@/ui/files'
import { isLetter } from '@/ui/letters'
import { drawingOf, type Drawing } from './drawing'

// In a link, a state's id is the name it has on the map.
export function docOf(machine: Automaton, names: ReadonlyMap<string, string>): AutomatonShareDoc {
  const { states, alphabet, transitions, startState, acceptStates } = named(machine, names)
  return { v: SHARE_VERSION, kind: 'automaton', states, alphabet: [...alphabet], transitions, start: startState, accept: acceptStates }
}

export function drawingIn(state: ShareState): Drawing | null {
  if (state.kind !== 'automaton' || !state.alphabet.every(isLetter)) return null
  const { states, alphabet, transitions, start, accept } = state
  return drawingOf(
    { states, transitions, startState: start, acceptStates: accept, alphabet: new Set(alphabet) },
    new Map(states.map(s => [s.id, s.label ?? s.id]))
  )
}
