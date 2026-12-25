import type { JSX, ReactNode } from 'react'
import type { Built } from '@/build/machines'
import type { LineColours } from '@/map/lines'
import type { Moment } from '@/run/run'
import { And, StateSet } from '@/ui/And'
import { Letters } from '@/ui/Letters'
import { behind, type Pick } from './behind'

function namesIn(built: Built) {
  return {
    nfa: (id: string) => built.nfa?.names.get(id) ?? id,
    dfa: (id: string) => built.dfa.names.get(id) ?? id,
    smallest: (id: string) => built.smallest.names.get(id) ?? id,
  }
}

const bold = (names: string[]) => names.sort().map(name => <b key={name}>{name}</b>)

// What the picked state is in the other two machines.
export function PickTold({ built, pick, piece, colours }: { built: Built; pick: Pick; piece: string | null; colours: LineColours }): JSX.Element {
  const name = namesIn(built)
  const { dfa, smallest } = behind(built, pick)
  const self = <b>{name[pick.which](pick.id)}</b>
  const set = (id: string) => {
    const states = built.sets.get(id) ?? []
    return states.length === 0 ? 'the empty set' : <StateSet names={states.map(name.nfa)} />
  }

  if (pick.which === 'nfa') {
    return (
      <>
        {piece ? <>{self} comes from <Letters text={piece} colours={colours} />.</> : <>{self} is a state of the NFA.</>}{' '}
        {dfa.length === 0 ? 'No string gets there.' : (
          <>It’s in the {dfa.length === 1 ? 'set' : 'sets'} of <And items={bold(dfa.map(name.dfa))} />, and the smallest DFA has <And items={bold(smallest.map(name.smallest))} /> for {dfa.length === 1 ? 'that' : 'those'}.</>
        )}
      </>
    )
  }
  if (pick.which === 'dfa') {
    const [home] = smallest
    const others = (built.groups.get(home) ?? []).filter(id => id !== pick.id)
    return (
      <>
        {self} stands for {set(pick.id)} of the NFA.{' '}
        {others.length === 0 ? <>The smallest DFA keeps it as <b>{name.smallest(home)}</b>.</> : <>In the smallest DFA it’s one state with <And items={bold(others.map(name.dfa))} />, called <b>{name.smallest(home)}</b>.</>}
      </>
    )
  }
  dfa.sort((a, b) => name.dfa(a).localeCompare(name.dfa(b)))
  if (dfa.length === 1) return <>{self} is the same state in both DFAs, and it stands for {set(dfa[0])} of the NFA.</>
  return (
    <>
      {self} stands for <And items={bold(dfa.map(name.dfa))} />, and those stand for the sets <And items={dfa.map(id => <span key={id}>{set(id)}</span>)} /> of the NFA.
    </>
  )
}

interface RunProps {
  built: Built
  word: string
  place: number
  moment: Moment
  // Undefined after a letter the regex doesn't have.
  dfaState: string | undefined
  done: boolean
  accepted: boolean
  colours: LineColours
}

// Where the three of them are after the same letters, and why that's the same place.
export function RunTold({ built, word, place, moment, dfaState, done, accepted, colours }: RunProps): ReactNode {
  const name = namesIn(built)
  if (dfaState === undefined) {
    const stranger = [...word].find(letter => !built.dfa.machine.alphabet.has(letter))!
    return <><Letters text={stranger} colours={colours} /> isn’t one of the regex’s letters, so none of the three has a move for it.</>
  }
  const inDfa = name.dfa(dfaState)
  const [home] = behind(built, { which: 'dfa', id: dfaState }).smallest
  const inSmallest = name.smallest(home)
  const end = name.nfa(built.nfa!.machine.acceptStates[0])
  const lost = moment.here.length === 0
  return (
    <>
      {place === 0 ? 'Before the first letter' : place > 8 ? `After ${place} letters` : <>After <Letters text={word.slice(0, place)} colours={colours} /></>}
      {lost ? ' the NFA has nowhere left to be. ' : <> the NFA could be in any of <StateSet names={moment.here.map(name.nfa)} />. </>}
      {inDfa === inSmallest ? <>That’s <b>{inDfa}</b> in both DFAs</> : <>That’s <b>{inDfa}</b> in the DFA and <b>{inSmallest}</b> in the smallest one</>}
      {lost ? ', and there’s no way out of it.' : '.'}
      {done && (accepted ? ` ${end} accepts, so all three do.` : lost ? ' So all three say no.' : ` ${end} isn’t in the set, so all three say no.`)}
    </>
  )
}
