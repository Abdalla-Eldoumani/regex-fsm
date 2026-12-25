import { useEffect, useRef, type CSSProperties, type Dispatch, type JSX, type ReactNode } from 'react'
import type { Machine } from '@/build/machines'
import { WALK, type LineColours } from '@/map/lines'
import { MachineMap } from '@/map/MachineMap'
import type { Moment } from '@/run/run'
import type { Action, Editing } from './drawing'
import { count } from './smaller'
import './board.css'

interface Props {
  editing: Editing
  dispatch: Dispatch<Action>
  drawn: Machine
  colours: LineColours
  lambda: string
  // Offer moves that read nothing.
  walks?: boolean
  // Where a run is. It waits out of sight while somebody draws a move.
  moment?: Moment | null
  place?: number
  children?: ReactNode
}

// The map, with a move drawn by picking the two states it joins.
export function Board({ editing, dispatch, drawn, colours, lambda, walks = true, moment, place, children }: Props): JSX.Element {
  const { now, past, future, picked } = editing
  const [from, to] = picked
  const board = useRef<HTMLElement>(null)
  const name = (id: string) => <b>{drawn.names.get(id)}</b>

  const letGo = () => {
    // The letters are about to go away, so the keyboard goes back to the map.
    const last = drawn.model.stations.findIndex(s => s.id === picked[picked.length - 1])
    board.current?.querySelectorAll<SVGGElement>('.map-station')[last]?.focus()
    dispatch({ type: 'let go' })
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && picked.length > 0) return letGo()
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return
      const key = e.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      // A field that isn't part of the drawing has its own undo.
      const field = e.target instanceof Element && e.target.closest('input, textarea')
      if (field && !field.closest('.edit-table')) return
      e.preventDefault()
      dispatch({ type: key === 'y' || e.shiftKey ? 'redo' : 'undo' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const say = from === undefined ? 'Pick a state to draw a move from it.'
    : to === undefined ? <>Now pick the state it goes to, or {name(from)} again for a loop.</>
    : from === to ? <>Which letters bring {name(from)} back to itself?</>
    : <>Which letters take {name(from)} to {name(to)}?</>
  const symbols = walks ? [...now.letters, null] : now.letters
  const joined = (symbol: string | null) => now.moves.some(m => !m.stray && m.from === from && m.to === to && m.symbol === symbol)

  return (
    <section className="board" ref={board}>
      <MachineMap
        {...drawn} colours={colours} lambda={lambda} maxScale={1.6}
        label={`The machine so far, with ${count(now.states.length)}`}
        here={from === undefined ? moment?.here : []} riding={from === undefined ? moment?.used : []} beat={place}
        picked={picked} onPick={id => dispatch({ type: 'pick', id })}
      />
      <div className="board-line">
        <p aria-live="polite">{say}</p>
        {to !== undefined && (
          <div className="board-letters" role="group" aria-label="Letters">
            {symbols.map((symbol, i) => (
              <button
                key={symbol ?? ''} type="button" autoFocus={i === 0} aria-pressed={joined(symbol)}
                style={{ '--line': symbol === null ? WALK : colours.get(symbol) } as CSSProperties}
                onClick={() => dispatch({ type: 'toggle', symbol })}
              >
                {symbol ?? lambda}
              </button>
            ))}
          </div>
        )}
        {from !== undefined && <button type="button" className="button" onClick={letGo}>{to === undefined ? 'Never mind' : 'Done'}</button>}
        <div className="board-tools">
          <button type="button" className="button" onClick={() => dispatch({ type: 'add' })}>Add a state</button>
          <button type="button" onClick={() => dispatch({ type: 'undo' })} disabled={past.length === 0}>Undo</button>
          <button type="button" onClick={() => dispatch({ type: 'redo' })} disabled={future.length === 0}>Redo</button>
          {children}
        </div>
      </div>
    </section>
  )
}
