import type { JSX } from 'react'
import { isLetter } from './letters'
import type { LineColours } from '@/map/lines'
import './letters.css'

// A string or a regex inside a sentence, with its letters as line signs.
export function Letters({ text, colours, empty = 'λ' }: { text: string; colours: LineColours; empty?: string }): JSX.Element {
  const shown = text === '' ? empty : text
  return (
    <span className="letters">
      <span className="sr-only">{shown}</span>
      <span aria-hidden="true">
        {[...shown].map((c, i) =>
          isLetter(c) ? <b key={i} style={{ background: colours.get(c) ?? 'var(--quiet)' }}>{c}</b> : <span key={i}>{c}</span>
        )}
      </span>
    </span>
  )
}
