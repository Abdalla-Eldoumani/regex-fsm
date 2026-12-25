import type { Automaton } from '@/core/automata/types'
import type { RegexNode } from '@/core/regex/ast'
import { rowLayout, type MapModel } from '@/map/layout'
import { regexWidth } from '@/map/regexSign'
import { END, START, type Label, type TakenOut } from './takeOut'

export interface Shot {
  model: MapModel
  labels: Label[]
}

// How much of a line its two states and the arrow take up.
const TAKEN = 86
const WIDEST = 1150

// One map for each round, and nothing on them moves: a state that's gone leaves its
// place empty, and longer labels spread out into it.
export function shoot({ before, rounds }: TakenOut, row: readonly string[], format: (regex: RegexNode) => string): Shot[] {
  const order = [START, ...row, END]
  const at = new Map(order.map((id, i) => [id, i]))
  const sets = [before, ...rounds.map(r => r.after)]
  const needed = sets.flat().map(({ from, to, regex }) => (regexWidth(format(regex)) + TAKEN) / Math.max(Math.abs(at.get(from)! - at.get(to)!), 1))
  const gap = Math.min(Math.max(128, ...needed), Math.max(WIDEST / (order.length - 1), 160))

  const shots = sets.map((labels, i): Shot => {
    const gone = new Set(rounds.slice(0, i).map(r => r.state))
    const machine: Automaton = {
      states: order.filter(id => !gone.has(id)).map(id => ({ id })),
      transitions: labels.map(({ from, to, regex }) => ({ from, to, symbol: regex.type === 'empty' ? null : format(regex) })),
      startState: START, acceptStates: [END], alphabet: new Set(),
    }
    return { labels, model: rowLayout(machine, order, gap) }
  })
  const sides = shots.map(({ model: { box } }) => [box.x, box.y, box.x + box.width, box.y + box.height])
  const [x, y] = [0, 1].map(side => Math.min(...sides.map(s => s[side])))
  const [right, bottom] = [2, 3].map(side => Math.max(...sides.map(s => s[side])))
  const box = { x, y, width: right - x, height: bottom - y }
  return shots.map(shot => ({ ...shot, model: { ...shot.model, box } }))
}
