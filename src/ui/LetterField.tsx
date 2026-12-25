import type { JSX } from 'react'
import { isLetter } from './letters'
import type { LineColours } from '@/map/lines'
import './letters.css'

interface Props {
  id: string
  label: string
  // Keep the label for screen readers only, when the page already says what goes here.
  bare?: boolean
  value: string
  onChange: (value: string) => void
  colours: LineColours
  size?: 'large' | 'medium'
  // The part of the text that the current step is about.
  lit?: readonly [number, number]
  // How many characters a run has read so far.
  read?: number
  // Where the text stops making sense.
  wrongAt?: number
  hint?: string
  describedBy?: string
}

// A plain text input. Its own text is see-through, and the letters are drawn over it
// as line signs, one for each character cell.
export function LetterField({ id, label, bare = false, value, onChange, colours, size = 'large', lit, read, wrongAt, hint, describedBy }: Props): JSX.Element {
  const cells = [...value]
  const line = lit ?? (read ? ([0, read] as const) : undefined)
  return (
    <div className="letter-field" data-size={size}>
      <label htmlFor={id} className={bare ? 'sr-only' : undefined}>{label}</label>
      <div className="letter-field-window">
        <div className="letter-field-strip" style={{ width: `calc(var(--cell) * ${Math.max(cells.length, hint?.length ?? 0) + 1})` }}>
          <div className="letter-field-signs" aria-hidden="true">
            {cells.map((c, i) => (
              <span key={i} data-wrong={i === wrongAt ? '' : undefined}>
                {isLetter(c) ? <b style={{ background: colours.get(c) ?? 'var(--quiet)' }}>{c}</b> : c}
              </span>
            ))}
            {wrongAt === cells.length && <span data-wrong="" />}
            {line && <i style={{ left: `calc(var(--cell) * ${line[0]})`, width: `calc(var(--cell) * ${line[1] - line[0]})` }} />}
          </div>
          <input
            id={id}
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder={hint}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            aria-describedby={describedBy}
            aria-invalid={wrongAt !== undefined || undefined}
          />
        </div>
      </div>
    </div>
  )
}
