import type { Dispatch, JSX, MouseEvent, ReactNode } from 'react'
import type { LineColours } from '@/map/lines'
import { isLetter } from '@/ui/letters'
import { Letters } from '@/ui/Letters'
import { cellField, cellText, LONGEST_NAME, nameField, symbolsOf, type Action, type Editing } from './drawing'
import './edit-table.css'

interface Props {
  editing: Editing
  dispatch: Dispatch<Action>
  colours: LineColours
  lambda: string
  // States a run is in.
  here?: readonly string[]
  // The alphabet comes with the question.
  given?: boolean
  walks?: boolean
}

// The whole machine as a table to type in. It does everything the map does, without
// a mouse.
export function EditTable({ editing: { now, typing }, dispatch, colours, lambda, here = [], given = false, walks = true }: Props): JSX.Element {
  const sign = (symbol: string | null) => (symbol === null ? lambda : <Letters text={symbol} colours={colours} />)
  const field = (key: string, value: string, change: (text: string) => Action) => ({
    value: typing?.field === key ? typing.text : value,
    onChange: (e: { target: { value: string } }) => dispatch(change(e.target.value)),
    onBlur: () => dispatch({ type: 'leave' }),
    autoComplete: 'off', autoCapitalize: 'off', autoCorrect: 'off', spellCheck: false,
  })

  const remove = (id: string) => (e: MouseEvent) => {
    const row = e.currentTarget.closest('tr')!
    const next = row.nextElementSibling ?? row.previousElementSibling
    next?.querySelector('button')?.focus()
    dispatch({ type: 'remove', id })
  }

  return (
    <section className="edit-table">
      <div className="edit-table-window">
        <table>
          <caption>Or fill in the table</caption>
          <thead>
            <tr>
              <th scope="col">State</th>
              <th scope="col">Start</th>
              <th scope="col">Accepts</th>
              {symbolsOf(now).map(symbol => <th key={symbol ?? ''} scope="col" className="edit-table-sign">{sign(symbol)}</th>)}
              <td />
            </tr>
          </thead>
          <tbody>
            {now.states.map(({ id, name }) => (
              <tr key={id} data-here={here.includes(id) ? '' : undefined}>
                <th scope="row">
                  <input
                    {...field(nameField(id), name, text => ({ type: 'name', id, text }))}
                    className="edit-table-state" data-accept={now.accept.includes(id) ? '' : undefined}
                    aria-label={`Name of ${name}`} maxLength={LONGEST_NAME}
                  />
                </th>
                <td><label><input type="radio" name="start" aria-label={`${name} is the start`} checked={now.start === id} onChange={() => dispatch({ type: 'start', id })} /></label></td>
                <td><label><input type="checkbox" aria-label={`${name} accepts`} checked={now.accept.includes(id)} onChange={() => dispatch({ type: 'accept', id })} /></label></td>
                {symbolsOf(now).map(symbol => (
                  <td key={symbol ?? ''}>
                    <input
                      {...field(cellField(id, symbol), cellText(now, id, symbol), text => ({ type: 'cell', id, symbol, text }))}
                      aria-label={`${name} on ${symbol ?? lambda}`} aria-describedby="edit-table-notes"
                      aria-invalid={now.moves.some(m => m.stray && m.from === id && m.symbol === symbol) || undefined}
                    />
                  </td>
                ))}
                <td>
                  <button type="button" aria-label={`Remove ${name}`} disabled={now.states.length === 1} onClick={remove(id)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div id="edit-table-notes" className="edit-table-notes" role="status">
        {problems({ now, typing }, sign).map((note, i) => <p key={i}>{note}</p>)}
      </div>
      {(!given || walks) && (
        <div className="edit-table-letters">
          {!given && (
            <label>
              Alphabet
              <input {...field('letters', now.letters.join(''), text => ({ type: 'letters', text }))} maxLength={40} size={8} aria-describedby="edit-table-notes" />
            </label>
          )}
          {walks && (
            <label>
              <input type="checkbox" checked={now.lambda} onChange={() => dispatch({ type: 'lambda' })} />
              Moves on {lambda}
            </label>
          )}
        </div>
      )}
    </section>
  )
}

// What was typed and can't be used yet.
function problems({ now, typing }: Pick<Editing, 'now' | 'typing'>, sign: (symbol: string | null) => ReactNode): ReactNode[] {
  const nameOf = (id: string) => now.states.find(s => s.id === id)?.name
  const found: ReactNode[] = []
  if (typing && now.states.some(s => nameField(s.id) === typing.field && s.name !== typing.text) && now.states.some(s => s.name === typing.text)) {
    found.push(<>Another state is already called <b>{typing.text}</b>.</>)
  }
  const odd = typing?.field === 'letters' && [...typing.text].find(c => c.trim() !== '' && c !== ',' && !isLetter(c))
  if (odd) found.push(<>{odd} can’t be a letter here{odd.length === 1 && ', because a regex uses it'}.</>)
  for (const { from, symbol, to, stray } of now.moves) {
    if (stray && symbolsOf(now).includes(symbol)) {
      found.push(<><b>{nameOf(from)}</b> goes to {to} on {sign(symbol)}, but no state is called {to}.</>)
    }
  }
  return found
}
