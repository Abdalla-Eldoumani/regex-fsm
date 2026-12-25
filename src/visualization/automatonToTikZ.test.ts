import { describe, it, expect } from 'vitest'
import { automatonToTikZ } from './automatonToTikZ'
import type { Automaton } from '@/core/automata/types'

type Edge = [from: string, symbol: string | null, to: string]

const machine = (ids: string[], edges: Edge[] = [], accept: string[] = []): Automaton => ({
  states: ids.map(id => ({ id })),
  transitions: edges.map(([from, symbol, to]) => ({ from, to, symbol })),
  startState: ids[0] ?? '',
  acceptStates: accept,
  alphabet: new Set(edges.flatMap(([, symbol]) => symbol ?? [])),
})

const arrows = (automaton: Automaton) => automatonToTikZ(automaton).split('\n').filter(line => line.startsWith('  ('))

describe('automatonToTikZ', () => {
  it('gives a picture that compiles on its own', () => {
    const endsInAb = machine(
      ['q0', 'q1', 'q2'],
      [['q0', 'a', 'q0'], ['q0', 'b', 'q0'], ['q0', 'a', 'q1'], ['q1', null, 'q2'], ['q2', 'b', 'q1']],
      ['q2']
    )
    expect(automatonToTikZ(endsInAb)).toBe(
      String.raw`% Requires: \usetikzlibrary{automata, positioning}
\begin{tikzpicture}[shorten >=1pt, node distance=2.8cm, on grid, auto]
\node[state,initial] (s0) at (0,0) {q0};
\node[state] (s1) at (3,0) {q1};
\node[state,accepting] (s2) at (6,0) {q2};
\path[->]
  (s0) edge[loop above] node {a + b} ()
  (s0) edge node {a} (s1)
  (s1) edge[bend left] node {$\lambda$} (s2)
  (s2) edge[bend left] node {b} (s1)
;
\end{tikzpicture}`
    )
  })

  it('goes around a state that is in the way', () => {
    // q0 q1 q2
    // q3 q4 q5
    // q6
    const ids = ['q0', 'q1', 'q2', 'q3', 'q4', 'q5', 'q6']
    expect(arrows(machine(ids, [['q0', 'a', 'q2'], ['q0', 'a', 'q6'], ['q6', 'a', 'q2'], ['q0', 'a', 'q4'], ['q0', 'a', 'q5']]))).toEqual([
      '  (s0) edge[bend left=45] node {a} (s2)',
      '  (s0) edge[bend left=45] node {a} (s6)',
      '  (s6) edge[bend left=45] node {a} (s2)',
      '  (s0) edge node {a} (s4)',
      '  (s0) edge node {a} (s5)',
    ])
  })

  it.each([
    ['{q0,q1}', String.raw`\{q0,q1\}`],
    ['∅', String.raw`$\emptyset$`],
    ['∅′', String.raw`$\emptyset$$'$`],
    ['a\\b', String.raw`a\textbackslash{}b`],
    ['50% & #1_$', String.raw`50\% \& \#1\_\$`],
    ['~^', String.raw`\textasciitilde{}\textasciicircum{}`],
  ])('writes the name %s so that TeX prints it', (name, tex) => {
    expect(automatonToTikZ(machine([name]))).toContain(`(s0) at (0,0) {${tex}};`)
    expect(arrows(machine(['q0', 'q1'], [['q0', name, 'q1']]))).toEqual([`  (s0) edge node {${tex}} (s1)`])
  })

  it('uses the label when a state has one, and leaves room for a long name', () => {
    const labelled = machine(['q0', 'q1'])
    labelled.states[0].label = 'start'
    expect(automatonToTikZ(labelled)).toContain('(s0) at (0,0) {start};')
    expect(automatonToTikZ(machine(['q0', '{q0,q1,q10,q2,q3,q4}']))).toContain('(s1) at (6,0)')
  })

  it('gives an empty picture for a machine with no states', () => {
    expect(automatonToTikZ(machine([])).split('\n').slice(2)).toEqual(['\\end{tikzpicture}'])
  })
})
