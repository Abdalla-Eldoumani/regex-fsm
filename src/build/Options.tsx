import type { JSX } from 'react'
import type { Method } from './machines'

const METHODS: { value: Method; name: string; how: string }[] = [
  { value: 'thompson', name: 'Through an NFA', how: 'Thompson’s construction, then sets of states' },
  { value: 'asu', name: 'From the syntax tree', how: 'which letters can come first, last and next to each other' },
  { value: 'brzozowski', name: 'By derivatives', how: 'what’s left of the regex after each letter (Brzozowski)' },
]

export function Options({ method, onMethod, alphabet, onAlphabet }: { method: Method; onMethod: (m: Method) => void; alphabet: string; onAlphabet: (a: string) => void }): JSX.Element {
  return (
    <details className="options">
      <summary>Options</summary>
      <div>
        <fieldset>
          <legend>How to get to a DFA</legend>
          {METHODS.map(({ value, name, how }) => (
            <label key={value}>
              <input type="radio" name="method" checked={method === value} onChange={() => onMethod(value)} />
              <span><b>{name}</b>, {how}</span>
            </label>
          ))}
        </fieldset>
        <label>
          Alphabet
          <input value={alphabet} onChange={e => onAlphabet(e.target.value)} placeholder="the letters in the regex" size={22} />
        </label>
      </div>
    </details>
  )
}
