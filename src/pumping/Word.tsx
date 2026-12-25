import type { JSX } from 'react'
import { useNotation } from '@/notation/useNotation'
import { Letters } from '@/ui/Letters'
import { COLOURS } from './colours'

export function Word({ text }: { text: string }): JSX.Element {
  const { glyphs } = useNotation()
  return <Letters text={text} colours={COLOURS} empty={glyphs.empty} />
}

// "a^b^" is aⁿbⁿ, with the letters as line signs.
export function Powers({ text, power }: { text: string; power: string }): JSX.Element {
  return <span className="powers">{[...text].map((char, i) => (char === '^' ? <sup key={i}>{power}</sup> : <Word key={i} text={char} />))}</span>
}
