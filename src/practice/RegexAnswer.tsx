import { useMemo, useState, type JSX } from 'react'
import { build } from '@/build/machines'
import { lineColours } from '@/map/lines'
import { MachineMap } from '@/map/MachineMap'
import { useRun } from '@/run/useRun'
import { LetterField } from '@/ui/LetterField'
import { check, type Verdict } from './check'
import type { Question } from './questions'
import { VerdictPanel } from './Verdict'

interface Props {
  question: Question
  text: string
  onText: (text: string) => void
  lambda: string
  onRight: () => void
  onNext?: () => void
}

export function RegexAnswer({ question: { exercise }, text, onText, lambda, onRight, onNext }: Props): JSX.Element {
  const colours = useMemo(() => lineColours(exercise.alphabet), [exercise])
  const [checked, setChecked] = useState<{ verdict: Verdict; text: string } | null>(null)
  const verdict = checked?.text === text ? checked.verdict : null
  const wrong = verdict?.is === 'wrong' ? verdict : null
  // A string can't run on a regex, so it runs on the smallest machine for it.
  const drawn = useMemo(() => (wrong ? build(text, 'thompson', new Set(exercise.alphabet)).smallest : null), [wrong, text, exercise])
  const running = useRun(drawn?.machine ?? null, wrong?.word ?? '')

  const checkIt = () => {
    const verdict = check({ kind: 'regex', src: text }, exercise)
    setChecked({ verdict, text })
    running.start()
    if (verdict.is === 'right') onRight()
  }

  return (
    <>
      <form onSubmit={e => { e.preventDefault(); checkIt() }}>
        <LetterField id="answer" label="Your regex" value={text} onChange={onText} colours={colours} wrongAt={verdict?.is === 'unreadable' ? verdict.at : undefined} />
      </form>
      <div className="practice-regex">
        <VerdictPanel
          verdict={verdict} right="It stands for exactly those strings." onCheck={checkIt} onNext={onNext}
          drawn={drawn} running={running} yours="your regex" colours={colours} lambda={lambda}
        />
        {drawn && (
          <MachineMap
            {...drawn} colours={colours} lambda={lambda} label="The smallest machine for your regex"
            here={running.moment?.here} riding={running.moment?.used} beat={running.place}
          />
        )}
      </div>
    </>
  )
}
