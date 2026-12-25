import type { JSX } from 'react'
import { Letters } from '@/ui/Letters'
import type { Label, Round } from './takeOut'
import { Place, type Words } from './tell'
import '@/ui/table.css'

interface Props {
  round: Round
  picked: number
  onPick: (way: number) => void
  // Labels the map cut short that aren't new, so they're nowhere else in full.
  cut: Label[]
  words: Words
}

// Every way through the state that's leaving, and what its label becomes.
export function Ways({ round, picked, onPick, cut, words: { name, format, colours } }: Props): JSX.Element {
  return (
    <div className="ways">
      <table className="transitions">
        <caption>Every way through {name(round.state)}</caption>
        <thead>
          <tr>
            <th scope="col">Going from</th>
            <th scope="col">New label</th>
          </tr>
        </thead>
        <tbody>
          {round.ways.map((way, i) => (
            <tr key={i} data-here={i === picked ? '' : undefined}>
              <th scope="row">
                <button type="button" aria-pressed={i === picked} onClick={() => onPick(i)}><Place id={way.from} name={name} /> to <Place id={way.to} name={name} /></button>
              </th>
              <td><Letters text={format(way.now)} colours={colours} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {cut.length > 0 && (
        <dl>
          {cut.map(({ from, to, regex }) => (
            <div key={`${from} ${to}`}>
              <dt><Place id={from} name={name} /> to <Place id={to} name={name} />, in full</dt>
              <dd><Letters text={format(regex)} colours={colours} /></dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}
