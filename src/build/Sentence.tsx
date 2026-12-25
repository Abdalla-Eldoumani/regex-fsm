import { useState, type JSX } from 'react'
import { useNotation } from '@/notation/useNotation'
import { isLetter } from '@/ui/letters'
import { KINDS, problem } from './sentences'

export function Sentence({ onUse }: { onUse: (regex: string) => void }): JSX.Element {
  const { format } = useNotation()
  const [letters, setLetters] = useState('ab')
  const [kindId, setKind] = useState(KINDS[0].id)
  const [value, setValue] = useState('aba')
  const kind = KINDS.find(k => k.id === kindId)!
  const alphabet = [...new Set([...letters].filter(isLetter))].sort()
  const wrong = problem(kind, alphabet, value)

  return (
    <details className="sentence">
      <summary>Don’t have a regex yet?</summary>
      <form onSubmit={e => { e.preventDefault(); if (!wrong) onUse(format(kind.regex(alphabet, value))) }}>
        <p>
          Strings over <input aria-label="Alphabet" value={letters} onChange={e => setLetters(e.target.value)} size={5} />{' '}
          that{' '}
          <select aria-label="What they do" value={kindId} onChange={e => setKind(e.target.value)}>
            {KINDS.map(k => <option key={k.id} value={k.id}>{k.text}</option>)}
          </select>{' '}
          <input aria-label={kind.needs === 'number' ? 'Number' : kind.needs === 'letter' ? 'Letter' : 'String'} value={value} onChange={e => setValue(e.target.value.trim())} size={7} />
        </p>
        <button type="submit" className="button" disabled={wrong !== null}>Write the regex</button>
        <span role="status">{wrong}</span>
      </form>
    </details>
  )
}
