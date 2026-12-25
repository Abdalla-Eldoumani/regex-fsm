import type { Automaton } from '@/core/automata/types'

/** The machine in sentences, for somebody who can't see the drawing. */
export function automatonToDescription(automaton: Automaton): string {
  const sigma = Array.from(automaton.alphabet).sort()
  const stateIds = automaton.states.map(s => s.id)
  const accept = automaton.acceptStates

  const alphabetText = sigma.length > 0 ? `Σ = {${sigma.join(', ')}}` : 'Σ = ∅'
  const acceptText = accept.length > 0 ? `A = {${accept.join(', ')}}` : 'A = ∅'

  const moves = automaton.transitions.map(t => `${t.from} on ${t.symbol ?? 'λ'} to ${t.to}`)

  // Said out loud, because a listener can't tell a dead end from something left out.
  const sources = new Set(automaton.transitions.map(t => t.from))
  const sinkNotes = stateIds
    .filter(id => !sources.has(id))
    .map(id => `${id} has no outgoing transitions.`)

  const stateCount = stateIds.length === 1 ? '1 state' : `${stateIds.length} states`
  const stateRoster = stateIds.length > 0 ? `${stateCount}: ${stateIds.join(', ')}.` : 'No states.'

  return [
    'Finite automaton (Q, Σ, δ, q₀, A).',
    `${alphabetText}.`,
    stateRoster,
    `Start state: ${automaton.startState}.`,
    `Accepting set ${acceptText}.`,
    `Transitions: ${moves.length > 0 ? `${moves.join('; ')}.` : 'none.'}`,
    ...sinkNotes,
  ].join(' ')
}
