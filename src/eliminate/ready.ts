import type { Automaton } from '@/core/automata/types'

export interface Ready {
  accepts: string
  machine: Automaton
}

// One word for each state, "A a>B b>A", with the start state first.
function machine(alphabet: string, accepting: string, ...rows: string[]): Automaton {
  const words = rows.map(row => row.split(' '))
  return {
    states: words.map(([id]) => ({ id })),
    transitions: words.flatMap(([from, ...moves]) => moves.map(move => ({ from, symbol: move[0], to: move.slice(2) }))),
    startState: words[0][0],
    acceptStates: [...accepting],
    alphabet: new Set(alphabet),
  }
}

export const READY: Ready[] = [
  { accepts: 'an even number of a’s', machine: machine('ab', 'A', 'A a>B b>A', 'B a>A b>B') },
  { accepts: 'strings whose third-last letter is a', machine: machine('ab', 'D', 'A a>A b>A a>B', 'B a>C b>C', 'C a>D b>D', 'D') },
  { accepts: 'binary numbers that divide by 3', machine: machine('01', 'A', 'A 0>A 1>B', 'B 0>C 1>A', 'C 0>B 1>C') },
  { accepts: 'an even number of a’s and of b’s', machine: machine('ab', 'A', 'A a>B b>C', 'B a>A b>D', 'C a>D b>A', 'D a>C b>B') },
]
