import type { JSX } from 'react'
import './mark.css'

// A tick or a cross in ink, always next to the word for it.
export function Mark({ yes }: { yes: boolean }): JSX.Element {
  return <svg className="mark" viewBox="0 0 24 24" aria-hidden="true"><path d={yes ? 'M4 13l5 5L20 6' : 'M6 6l12 12M18 6L6 18'} /></svg>
}
