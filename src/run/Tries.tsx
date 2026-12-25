import type { JSX } from 'react'
import type { DFA } from '@/core/automata/types'
import type { LineColours } from '@/map/lines'
import { Letters } from '@/ui/Letters'
import { shortest } from './shortest'

// The shortest strings on each side of the language, ready to run.
export function Tries({ machine, colours, lambda, onTry }: { machine: DFA; colours: LineColours; lambda: string; onTry: (word: string) => void }): JSX.Element {
  const row = (accepted: boolean) => {
    const words = shortest(machine, accepted, 6)
    return (
      <>
        <dt>{accepted ? 'Accepts' : 'Rejects'}</dt>
        <dd>
          {words.length === 0 && <span className="tries-none">nothing</span>}
          {words.map(w => (
            <button key={w} type="button" onClick={() => onTry(w)}><Letters text={w} colours={colours} empty={lambda} /></button>
          ))}
        </dd>
      </>
    )
  }
  return (
    <section className="tries">
      <h2>Shortest strings</h2>
      <dl>
        {row(true)}
        {row(false)}
      </dl>
    </section>
  )
}
