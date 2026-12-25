import type { JSX } from 'react'
import type { LineColours } from '@/map/lines'
import { And } from '@/ui/And'
import { Letters } from '@/ui/Letters'
import type { Paired, Swapped } from './combine'

const RULE = {
  both: 'both halves do',
  either: 'at least one half does',
  first: 'the first half does and the second doesn’t',
  one: 'exactly one half does',
}

// Step 0 is the first pair, then one step for each move, then the rule.
export function PairTold({ paired, step, colours }: { paired: Paired; step: number; colours: LineColours }): JSX.Element {
  const { first, second, result, halves, moves, how } = paired
  const pair = (id: string) => <b>{result.names.get(id)}</b>
  const left = (id: string) => <b>{first.names.get(halves.get(id)![0])}</b>
  const right = (id: string) => <b>{second.names.get(halves.get(id)![1])}</b>

  if (step === 0) {
    const start = result.machine.startState
    return <>The two machines read the string together. One starts in {left(start)} and the other in {right(start)}, so the first pair is {pair(start)}.</>
  }
  if (step <= moves.length) {
    const { from, symbol, to, isNew } = moves[step - 1]
    return (
      <>
        From {pair(from)}, reading <Letters text={symbol} colours={colours} /> goes to {left(to)} and {right(to)}{isNew ? <>, so {pair(to)} is new.</> : <>. {pair(to)} is already there.</>}
      </>
    )
  }
  const all = first.machine.states.length * second.machine.states.length
  const { acceptStates } = result.machine
  const names = [...result.names].filter(([id]) => acceptStates.includes(id)).map(([, name]) => <b key={name}>{name}</b>)
  return (
    <>
      {all === 1 ? 'There’s only one pair.' : halves.size === all ? `That’s all ${all} pairs.` : `Only ${halves.size} of the ${all} pairs can happen.`}{' '}
      A pair accepts when {RULE[how]},{' '}
      {names.length === 0 ? 'and none of these do, so it rejects every string.'
        : names.length === halves.size ? 'and here they all do, so it accepts every string.'
        : names.length > 6 ? `and ${names.length} of them do.`
        : <>so that’s <And items={names} />.</>}
    </>
  )
}

// Step 0 is the machine with its missing moves, then they're filled in, then the swap.
export function SwapTold({ swapped, step }: { swapped: Swapped; step: number }): JSX.Element {
  const { first, dead } = swapped
  if (step === 0) return dead === null ? <>This is the smallest DFA for the regex.</> : <>This is the smallest DFA for the regex, with the moves that go nowhere left out.</>
  if (step === 1) {
    return dead === null
      ? <>Every state already has a move for every letter, so there’s nothing to add.</>
      : <>Every state needs a move for every letter. The missing ones all go to a dead state, <b>{first.names.get(dead)}</b>.</>
  }
  return (
    <>
      Now the states that accepted don’t, and the rest do.{' '}
      {dead === null ? 'That only works because no move was missing. A string that gets stuck is' : 'The missing moves had to go in first, because a string that gets stuck would be'} rejected before the swap and after it.
    </>
  )
}
