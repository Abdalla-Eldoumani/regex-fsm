import type { JSX } from 'react'
import type { LineColours } from '@/map/lines'
import { Letters } from '@/ui/Letters'

// A sentence with its letters in braces, like "ends in {ab}".
export function Words({ text, colours }: { text: string; colours: LineColours }): JSX.Element {
  return <>{text.split(/\{([^}]*)\}/).map((part, i) => (i % 2 === 1 ? <Letters key={i} text={part} colours={colours} /> : part))}</>
}
