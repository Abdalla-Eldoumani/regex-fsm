import type { JSX } from 'react'
import type { Machine } from '@/build/machines'
import type { LineColours } from '@/map/lines'
import { Letters } from '@/ui/Letters'
import { kindOf } from './kind'

const COUNTS: Record<number, string> = { 2: 'two', 3: 'three', 4: 'four' }

// What the machine is right now, and the first thing that makes it so.
export function About({ drawn: { machine, names }, colours, lambda }: { drawn: Machine; colours: LineColours; lambda: string }): JSX.Element {
  const kind = kindOf(machine)
  if (kind.is === 'dfa') return machine.alphabet.size > 0 ? <>This is a DFA.</> : <>The alphabet has no letters in it yet.</>

  const state = <b>{names.get(kind.state)}</b>
  if (kind.is === 'nfa') {
    return (
      <>
        This is an NFA, because {state} has{' '}
        {kind.symbol === null
          ? <>a move on {lambda}.</>
          : <>{COUNTS[kind.moves] ?? kind.moves} moves on <Letters text={kind.symbol} colours={colours} />.</>}
      </>
    )
  }

  const { letters, others } = kind
  return (
    <>
      This isn’t a complete DFA yet. {state} has no move on{' '}
      {letters.map((l, i) => (
        <span key={l}>{i === 0 ? '' : i === letters.length - 1 ? ' or ' : ', '}<Letters text={l} colours={colours} /></span>
      ))}
      {others > 0 && (others === 1 ? ', and one more is missing' : `, and ${others} more are missing`)}.
    </>
  )
}
