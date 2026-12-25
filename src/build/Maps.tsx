import { useState, type JSX } from 'react'
import type { LineColours } from '@/map/lines'
import { MachineMap, type Shown } from '@/map/MachineMap'
import type { Moment } from '@/run/run'
import type { Built, Frame } from './machines'

interface Props {
  built: Built
  frame: Frame
  // The finished machine this frame stops at, if it's one of the named stops.
  stop: string | undefined
  colours: LineColours
  lambda: string
  moment: Moment | null
  // Where the NFA is while its DFA runs.
  nfaMoment: Moment | null
  place: number
}

export function Maps(props: Props): JSX.Element {
  const { built, frame, stop, colours, lambda, moment, place } = props
  const shared = { colours, lambda }

  if (frame.stage === 'regex' || frame.stage === 'nfa') {
    const machine = built.nfa ?? built.dfa
    const steps = built.frames.flatMap(f => (f.stage === 'nfa' ? [f.step] : [])).slice(0, frame.stage === 'nfa' ? frame.count : 0)
    const shown: Shown = {
      stations: new Set(steps.flatMap(s => s.addedStates)),
      routes: new Set(steps.flatMap(s => s.addedTransitions)),
    }
    return (
      <MachineMap
        {...shared} {...machine} shown={stop === 'NFA' ? undefined : shown} planned maxScale={1.45}
        label={`NFA with ${machine.machine.states.length} states`}
        here={stop === 'NFA' ? moment?.here : frame.stage === 'nfa' ? frame.step.addedStates : []}
        riding={stop === 'NFA' ? moment?.used : undefined} beat={place}
      />
    )
  }
  if (frame.stage === 'dfa') return <SubsetMaps {...props} frame={frame} />

  const { step } = frame
  if (stop === 'Smallest DFA') {
    const { smallest } = built
    return (
      <MachineMap
        {...shared} {...smallest} maxScale={1.6} label={`Smallest DFA, with ${count(smallest.machine.states.length)}`}
        here={moment?.here} riding={moment?.used} beat={place}
      />
    )
  }
  const groupOf = step.kind === 'min-unreachable' ? undefined : new Map(step.groups.flatMap((g, i) => g.map(id => [id, i] as const)))
  const about = step.kind === 'min-split'
    ? built.dfa.machine.transitions.flatMap((t, i) => (t.symbol === step.symbol && step.group.includes(t.from) ? [i] : []))
    : undefined
  return (
    <MachineMap
      {...shared} {...built.dfa} maxScale={1.5} label="The DFA, with its states in groups" groupOf={groupOf} about={about}
      here={step.kind === 'min-split' ? [step.because.a, step.because.b] : []}
    />
  )
}

// The NFA above and the DFA below. Pick a state of the DFA to see the set it stands for.
function SubsetMaps({ built, frame, stop, colours, lambda, moment, nfaMoment, place }: Props & { frame: Extract<Frame, { stage: 'dfa' }> }): JSX.Element {
  const [picked, pick] = useState<string | null>(null)
  const { dfa, nfa } = built
  const { step } = frame
  const steps = built.frames.flatMap(f => (f.stage === 'dfa' && f.step ? [f.step] : [])).slice(0, frame.count)
  const shown: Shown | undefined = step
    ? {
        stations: new Set(steps.map(s => (s.kind === 'subset' ? s.to : s.state))),
        routes: new Set(steps.flatMap(s => (s.kind === 'subset' ? [s.transition] : []))),
      }
    : undefined
  const chosen = stop && picked !== null && dfa.names.has(picked) ? picked : null
  const from = step?.kind === 'subset' ? built.sets.get(step.from) ?? [] : []
  const taken = nfa && step?.kind === 'subset'
    ? nfa.machine.transitions.flatMap((t, i) => (t.symbol === step.symbol && from.includes(t.from) ? [i] : []))
    : []
  const set = step?.kind === 'subset' ? step.closure : step?.set
  const beat = stop ? place : frame.count
  return (
    <>
      {nfa && (
        <MachineMap
          colours={colours} lambda={lambda} {...nfa} label="The NFA" maxScale={0.96} beat={beat}
          here={chosen ? built.sets.get(chosen) : stop ? nfaMoment?.here : set}
          riding={chosen ? [] : stop ? nfaMoment?.used : taken}
        />
      )}
      <MachineMap
        colours={colours} lambda={lambda} {...dfa} shown={shown} label={`DFA with ${count(dfa.machine.states.length)}`} maxScale={1.25} beat={beat}
        here={chosen ? [] : stop ? moment?.here : step?.kind === 'subset' ? [step.to] : step ? [step.state] : []}
        riding={chosen ? [] : stop ? moment?.used : step?.kind === 'subset' ? [step.transition] : []}
        picked={chosen ? [chosen] : []} onPick={stop && nfa ? id => pick(id === picked ? null : id) : undefined}
      />
    </>
  )
}

function count(n: number): string {
  return n === 1 ? '1 state' : `${n} states`
}
