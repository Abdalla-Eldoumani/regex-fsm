import type { JSX } from 'react'
import type { LineColours } from '@/map/lines'
import { LetterField } from '@/ui/LetterField'
import type { Running } from './useRun'
import './run.css'

interface Props {
  word: string
  onWord: (word: string) => void
  running: Running
  names: ReadonlyMap<string, string>
  colours: LineColours
  lambda: string
  // An NFA can be in many places at once, so it's told differently.
  many?: boolean
}

export function RunBar({ word, onWord, running, names, colours, lambda, many = false }: Props): JSX.Element | null {
  const { run, place, moment, going, done, start, stop } = running
  if (!run || !moment) return null
  const here = moment.here.map(id => names.get(id) ?? id).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  return (
    <section className="run">
      <LetterField id="word" label="String to try" value={word} onChange={onWord} colours={colours} size="medium" read={place} hint={lambda} />
      <button type="button" className="button" onClick={going ? stop : start}>{going ? 'Stop' : done ? 'Run it again' : 'Run it'}</button>
      {done ? (
        <p className="run-says" role="status">
          <strong>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={run.accepted ? 'M4 13l5 5L20 6' : 'M6 6l12 12M18 6L6 18'} /></svg>
            {run.accepted ? 'Accepted' : 'Rejected'}
          </strong>
          {!many && here.length > 0 && <span>It ends in {here[0]}.</span>}
          {here.length === 0 && <span>There was no way to go on.</span>}
        </p>
      ) : (
        <p className="run-says">{here.length === 0 ? 'Stuck' : many ? `Could be in ${here.join(', ')}` : `In ${here[0]}`}</p>
      )}
    </section>
  )
}
