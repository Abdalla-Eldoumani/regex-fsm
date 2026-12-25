import type { JSX } from 'react'
import { INK, WALK, type LineColours } from '@/map/lines'
import type { Machine } from '@/build/machines'
import type { Run } from './run'

const COLUMN = 118
const ROW = 25
const LEFT = 34

// Every way the NFA could go, at once. Letters run left to right, states top to
// bottom, and a dot means the NFA could be in that state at that moment.
export function Timetable({ machine, word, run, place, colours }: { machine: Machine; word: string; run: Run; place: number; colours: LineColours }): JSX.Element {
  const { machine: nfa, names } = machine
  const visited = new Set(run.moments.flatMap(m => m.here))
  const rows = nfa.states.map(s => s.id).filter(id => visited.has(id))
    .sort((a, b) => (names.get(a) ?? a).localeCompare(names.get(b) ?? b, undefined, { numeric: true }))
  const y = new Map(rows.map((id, i) => [id, 46 + i * ROW]))
  const x = (i: number) => LEFT + 24 + i * COLUMN
  const accepts = new Set(nfa.acceptStates)
  const width = x(word.length) + 40
  const height = 46 + rows.length * ROW

  return (
    <figure className="timetable">
      <figcaption>
        <h2>Every way through</h2>
        <p>The NFA doesn’t choose. A dot is a state it could be in after that many letters. If the last column has a dot in a double ring, the string is accepted.</p>
      </figcaption>
      <div>
        <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={`States the NFA could be in after each letter of ${word || 'the empty string'}`}>
          {rows.map(id => (
            <g key={id}>
              <line x1={LEFT} x2={width - 16} y1={y.get(id)} y2={y.get(id)} stroke="#dde5ee" />
              <text x={LEFT - 10} y={y.get(id)} dy="0.35em" textAnchor="end" fontSize={14} fill={INK}>{names.get(id)}</text>
            </g>
          ))}
          {[...word].map((letter, i) => (
            <g key={i} transform={`translate(${(x(i) + x(i + 1)) / 2} 16)`} opacity={i < place ? 1 : 0.4}>
              <circle r={12} fill={colours.get(letter) ?? WALK} />
              <text dy="0.34em" textAnchor="middle" fontSize={16} fontWeight={700} fill="#fff">{letter}</text>
            </g>
          ))}
          {run.moments.flatMap((moment, i) => moment.used.map(index => {
            const t = nfa.transitions[index]
            return (
              <line
                key={`${i} ${index}`} x1={x(i - 1)} y1={y.get(t.from)} x2={x(i)} y2={y.get(t.to)} opacity={i <= place ? 1 : 0.18}
                stroke={colours.get(t.symbol!) ?? WALK} strokeWidth={5} strokeLinecap="round"
              />
            )
          }))}
          {run.moments.flatMap((moment, i) => moment.here.map(id => (
            <g key={`${i} ${id}`} transform={`translate(${x(i)} ${y.get(id)})`} opacity={i <= place ? 1 : 0.18}>
              {accepts.has(id) && <circle r={9.5} fill="#fff" stroke={INK} strokeWidth={2} />}
              <circle r={5.5} fill={INK} />
            </g>
          )))}
        </svg>
      </div>
    </figure>
  )
}
