import { describe, it, expect } from 'vitest'
import { gradeChallenge } from '@/core/challenges/grade'
import { Exercise, GradeResult } from '@/core/challenges/types'
import { CHALLENGES } from '@/core/challenges/bank'
import { FIND_THE_BUG } from '@/core/challenges/findTheBug'
import { parseEdgeLabel } from '@/editor/edgeLabel'
import { Automaton, TooLargeError } from '@/core/automata/types'

const exercise = (id: string) => CHALLENGES.find(c => c.id === id)!
const right: GradeResult = { kind: 'verdict', verdict: { equivalent: true } }
const wrong = (counterexample: string, acceptedBy: 'student' | 'reference'): GradeResult => ({
  kind: 'verdict',
  verdict: { equivalent: false, counterexample, acceptedBy },
})

// Edges are written the way they're drawn: a state, the label on the arrow, a state.
function drawn(accept: string[], ...edges: Array<[string, string, string]>): Automaton {
  const transitions = edges.flatMap(([from, label, to]) => {
    const parsed = parseEdgeLabel(label)
    if (!parsed.ok) throw new Error(parsed.error)
    return parsed.symbols.map(symbol => ({ from, to, symbol }))
  })
  return {
    states: [...new Set([...edges.flatMap(([from, , to]) => [from, to]), ...accept])].map(id => ({ id })),
    transitions,
    startState: 's0',
    acceptStates: accept,
    alphabet: new Set(transitions.flatMap(t => t.symbol ?? [])),
  }
}

const gradeDrawing = (id: string, automaton: Automaton) =>
  gradeChallenge({ kind: 'automaton', automaton }, exercise(id))
const gradeText = (id: string, src: string) => gradeChallenge({ kind: 'regex', src }, exercise(id))

const endsAb = drawn(['s2'], ['s0', 'a', 's1'], ['s0', 'b', 's0'], ['s1', 'a', 's1'], ['s1', 'b', 's2'], ['s2', 'a', 's1'], ['s2', 'b', 's0'])

describe('gradeChallenge', () => {
  it('passes a right machine whatever it looks like', () => {
    expect(gradeDrawing('dfa-ends-ab', endsAb)).toEqual(right)
  })

  it('passes the textbook NFA with both letters on one arrow', () => {
    const containsAa = drawn(['s2'], ['s0', 'a,b', 's0'], ['s0', 'a', 's1'], ['s1', 'a', 's2'], ['s2', 'a,b', 's2'])
    expect(gradeDrawing('nfa-contains-aa', containsAa)).toEqual(right)
  })

  it('gives the shortest string that is wrong, and which side takes it', () => {
    expect(gradeDrawing('dfa-ends-ab', drawn(['s0'], ['s0', 'a b', 's0']))).toEqual(wrong('', 'student'))
    expect(gradeText('regex-ends-b', '(a + b)*')).toEqual(wrong('', 'student'))
    expect(gradeText('regex-ends-b', 'a*b')).toEqual(wrong('bb', 'reference'))
  })

  it('grades an empty drawing as the machine that accepts nothing', () => {
    const empty: Automaton = { states: [], transitions: [], startState: '', acceptStates: [], alphabet: new Set() }
    expect(gradeDrawing('dfa-ends-ab', empty)).toEqual(wrong('ab', 'reference'))
  })

  describe('when the exercise asks for a DFA', () => {
    const nfa = drawn(['s2'], ['s0', 'a,b', 's0'], ['s0', 'a', 's1'], ['s1', 'b', 's2'])

    it('names the state and the letter with two moves', () => {
      expect(gradeDrawing('dfa-ends-ab', nfa)).toEqual({ kind: 'not-a-dfa', state: 's0', symbol: 'a', moves: 2 })
    })

    it('names a state with a λ-move', () => {
      const withLambda = drawn(['s3'], ...endsAb.transitions.map(t => [t.from, t.symbol!, t.to] as [string, string, string]), ['s2', 'λ', 's3'])
      expect(gradeDrawing('dfa-ends-ab', withLambda)).toEqual({ kind: 'not-a-dfa', state: 's2', symbol: null, moves: 1 })
    })

    it('names a state with no move on a letter', () => {
      const startsA = drawn(['s1'], ['s0', 'a', 's1'], ['s1', 'a,b', 's1'])
      expect(gradeChallenge({ kind: 'automaton', automaton: startsA }, { ...exercise('nfa-starts-a'), type: 'dfa' })).toEqual({
        kind: 'not-a-dfa',
        state: 's0',
        symbol: 'b',
        moves: 0,
      })
    })

    it('gives a wrong string first, because that has to be fixed anyway', () => {
      const wrongAndNfa = drawn(['s1'], ['s0', 'a,b', 's0'], ['s0', 'a', 's1'])
      expect(gradeDrawing('dfa-ends-ab', wrongAndNfa)).toEqual(wrong('a', 'student'))
    })

    it('leaves the exercises that ask for an NFA alone', () => {
      expect(gradeChallenge({ kind: 'automaton', automaton: nfa }, { ...exercise('dfa-ends-ab'), type: 'nfa' })).toEqual(right)
    })
  })

  it('names the letters that are not in the alphabet', () => {
    expect(gradeText('regex-ends-b', '(a + b)*b + c')).toEqual({ kind: 'outside-alphabet', symbols: ['c'] })
    expect(gradeText('regex-ends-b', '1(a + b)*b2 + 1')).toEqual({ kind: 'outside-alphabet', symbols: ['1', '2'] })
    const withC = drawn(['s2'], ...endsAb.transitions.map(t => [t.from, t.symbol!, t.to] as [string, string, string]), ['s0', 'c', 's2'])
    expect(gradeDrawing('dfa-ends-ab', withC)).toEqual({ kind: 'outside-alphabet', symbols: ['c'] })
  })

  it('says what is wrong with the text, and where', () => {
    expect(gradeText('regex-ends-b', '  ')).toEqual({ kind: 'error', error: 'Enter a regular expression.', position: 0 })
    expect(gradeText('regex-ends-b', ' (a + b')).toEqual({ kind: 'error', error: 'A closing bracket is missing.', position: 1 })
  })

  it('does not mix up two answers graded one after the other', () => {
    const abc1: Exercise = { id: 'abc1', type: 'regex', prompt: '', alphabet: ['a', 'b', 'c', '1'], reference: 'b(ab)*1(1a + 1c)' }
    gradeChallenge({ kind: 'regex', src: 'a*(a + b)ba' }, abc1)
    expect(gradeChallenge({ kind: 'regex', src: 'b(ab)*11(a + c)' }, abc1)).toEqual(right)
  })

  it('throws TooLargeError when the answer is too large to compare', () => {
    // The 9th letter from the end is an a, which takes 2^9 states.
    expect(() => gradeText('regex-ends-b', '(a+b)*a' + '(a+b)'.repeat(8))).toThrow(TooLargeError)
    expect(() => gradeText('regex-ends-b', '('.repeat(400) + 'b' + ')'.repeat(400))).toThrow(TooLargeError)
  })

  it('takes every find-the-bug machine as a DFA once its bug is fixed', () => {
    const [notStartsAbc, bugEndsAb] = FIND_THE_BUG
    const fixed: Array<[typeof notStartsAbc, Automaton]> = [
      [notStartsAbc, { ...notStartsAbc.broken, acceptStates: [...notStartsAbc.broken.acceptStates, 'q2'] }],
      [bugEndsAb, { ...bugEndsAb.broken, transitions: bugEndsAb.broken.transitions.map(t => (t.from === 'q1' && t.symbol === 'a' ? { ...t, to: 'q1' } : t)) }],
    ]
    for (const [bug, automaton] of fixed) {
      expect(gradeChallenge({ kind: 'automaton', automaton }, { ...bug, type: 'dfa' })).toEqual(right)
    }
  })
})
