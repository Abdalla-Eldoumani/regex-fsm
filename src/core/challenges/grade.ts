import { parse } from '@/core/regex/parser'
import { RegexSyntaxError } from '@/core/regex/error'
import { buildNFA } from '@/core/algorithms/thompson'
import { nfaToDFA } from '@/core/algorithms/subset'
import { equivalence } from '@/core/algorithms/equivalence'
import { Automaton } from '@/core/automata/types'
import { StudentInput, GradeResult, Exercise } from './types'

/** Compares languages, so a right answer passes whatever it looks like. */
export function gradeChallenge(input: StudentInput, exercise: Exercise): GradeResult {
  const sigma = new Set(exercise.alphabet)

  let answer: Automaton
  try {
    answer = input.kind === 'regex' ? buildNFA(parse(input.src)) : input.automaton
  } catch (e) {
    if (!(e instanceof RegexSyntaxError)) throw e
    return { kind: 'error', error: e.message, position: e.position }
  }

  // The comparison only reads strings over sigma, so it would never notice these.
  const used = new Set(answer.transitions.map(t => t.symbol))
  const symbols = [...used].filter((s): s is string => s !== null && !sigma.has(s))
  if (symbols.length > 0) return { kind: 'outside-alphabet', symbols }

  const reference = nfaToDFA(buildNFA(parse(exercise.reference)), sigma)
  const verdict = equivalence(nfaToDFA(answer, sigma), reference, sigma)
  const spot = verdict.equivalent && exercise.type === 'dfa' ? notDeterministic(answer, sigma) : undefined
  return spot ? { kind: 'not-a-dfa', ...spot } : { kind: 'verdict', verdict }
}

// A choice comes before a missing move, because the choice is what makes it an NFA.
function notDeterministic(answer: Automaton, sigma: Set<string>) {
  const spots = answer.states.flatMap(({ id: state }) =>
    [null, ...sigma].map(symbol => {
      const edges = answer.transitions.filter(t => t.from === state && t.symbol === symbol)
      return { state, symbol, moves: new Set(edges.map(t => t.to)).size }
    })
  )
  return (
    spots.find(s => s.moves > (s.symbol === null ? 0 : 1)) ??
    spots.find(s => s.symbol !== null && s.moves === 0)
  )
}
