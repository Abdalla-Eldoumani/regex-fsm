import type { JSX } from 'react'
import { Letters } from './Letters'
import { deadState, rowOrder } from '@/map/layout'
import type { LineColours } from '@/map/lines'
import type { Machine } from '@/build/machines'
import './table.css'

interface Props {
  machine: Machine
  colours: LineColours
  here?: readonly string[]
  // What each state stands for in the machine before this one.
  sets?: ReadonlyMap<string, string[]> | null
}

export function TransitionTable({ machine: { machine, names }, colours, here = [], sets }: Props): JSX.Element {
  const letters = [...machine.alphabet].sort()
  const go = new Map(machine.transitions.map(t => [`${t.from} ${t.symbol}`, t.to]))
  const dead = deadState(machine)
  const name = (id: string) => names.get(id) ?? id
  const withSets = sets && [...sets.entries()].some(([id, set]) => set.join('') !== name(id))
  return (
    <table className="transitions">
      <caption>The same machine as a table</caption>
      <thead>
        <tr>
          <th scope="col">State</th>
          {letters.map(l => <th key={l} scope="col"><Letters text={l} colours={colours} /></th>)}
          {withSets && <th scope="col">Stands for</th>}
        </tr>
      </thead>
      <tbody>
        {rowOrder(machine).map(id => (
          <tr key={id} data-here={here.includes(id) ? '' : undefined} data-dead={id === dead ? '' : undefined}>
            <th scope="row">
              <span className="transitions-state" data-accept={machine.acceptStates.includes(id) ? '' : undefined}>{name(id)}</span>
              {id === machine.startState && <small>start</small>}
              {machine.acceptStates.includes(id) && <small>accepts</small>}
              {id === dead && <small>no way out</small>}
            </th>
            {letters.map(l => <td key={l}>{go.has(`${id} ${l}`) ? name(go.get(`${id} ${l}`)!) : ''}</td>)}
            {withSets && <td className="set">{sets.get(id)?.length ? `{${sets.get(id)!.join(', ')}}` : 'nothing'}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
