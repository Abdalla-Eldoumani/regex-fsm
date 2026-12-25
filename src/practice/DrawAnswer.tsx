import { useMemo, useState, type Dispatch, type JSX } from 'react'
import type { Automaton } from '@/core/automata/types'
import { Board } from '@/draw/Board'
import type { Action, Drawing, Editing } from '@/draw/drawing'
import { EditTable } from '@/draw/EditTable'
import { useDrawn } from '@/draw/useDrawn'
import { lineColours } from '@/map/lines'
import { useRun } from '@/run/useRun'
import { check, type Verdict } from './check'
import type { Question } from './questions'
import { VerdictPanel } from './Verdict'

interface Props {
  question: Question
  editing: Editing
  dispatch: Dispatch<Action>
  // What the question starts with.
  first: Drawing
  lambda: string
  onRight: () => void
  onNext?: () => void
}

export function DrawAnswer({ question: { exercise }, editing, dispatch, first, lambda, onRight, onNext }: Props): JSX.Element {
  const drawn = useDrawn(editing.now)
  const { machine } = drawn
  const colours = useMemo(() => lineColours(exercise.alphabet), [exercise])
  const [checked, setChecked] = useState<{ verdict: Verdict; machine: Automaton } | null>(null)
  // The wrong string outlives a change, to show what the change did to it.
  const verdict = checked && (checked.verdict.is === 'wrong' || checked.machine === machine) ? checked.verdict : null
  const running = useRun(verdict?.is === 'wrong' ? machine : null, verdict?.is === 'wrong' ? verdict.word : '')
  const walks = exercise.type === 'nfa'

  const checkIt = () => {
    const verdict = check({ kind: 'automaton', automaton: machine }, exercise)
    setChecked({ verdict, machine })
    running.start()
    if (verdict.is === 'right') onRight()
  }

  return (
    <>
      <Board editing={editing} dispatch={dispatch} drawn={drawn} colours={colours} lambda={lambda} walks={walks} moment={running.moment} place={running.place}>
        <button type="button" onClick={() => dispatch({ type: 'load', drawing: first })}>Start over</button>
      </Board>
      <div className="practice-below">
        <EditTable editing={editing} dispatch={dispatch} colours={colours} lambda={lambda} here={running.moment?.here} given walks={walks} />
        <VerdictPanel
          verdict={verdict} right="It accepts exactly those strings." onCheck={checkIt} onNext={onNext}
          drawn={drawn} running={running} yours="your machine" colours={colours} lambda={lambda}
        />
      </div>
    </>
  )
}
