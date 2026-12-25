import type { CSSProperties, JSX } from 'react'
import type { Split } from '@/core/pumping/pumpingGame'
import { Word } from './Word'

// The string in its three parts. Every round adds another y, up to `most` of them.
export function Strip({ split: { x, y, z }, times, most }: { split: Split; times: number; most: number }): JSX.Element {
  const longest = x.length + most * y.length + z.length
  return (
    <div className="strip" role="img" aria-label={`x is ${x || 'empty'}, y is ${y} and is there ${times === 1 ? 'once' : `${times} times`}, z is ${z || 'empty'}`}>
      <div style={{ '--letters': longest } as CSSProperties}>
        {x && <Part name="x" text={x} />}
        {Array.from({ length: most }, (_, i) => <Part key={i} name="y" text={y} gone={i >= times} />)}
        {z && <Part name="z" text={z} />}
      </div>
    </div>
  )
}

function Part({ name, text, gone = false }: { name: string; text: string; gone?: boolean }): JSX.Element {
  return (
    <div className="strip-part" data-gone={gone ? '' : undefined}>
      <div>
        <Word text={text} />
        <span className="strip-name">{name}</span>
      </div>
    </div>
  )
}
