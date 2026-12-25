import { useMemo, useState, type JSX } from 'react'
import { Link } from 'react-router-dom'
import { build, type Built, type Machine } from '@/build/machines'
import { attempt, useLast, useRegex } from '@/build/useRegex'
import { lineColours } from '@/map/lines'
import { MachineMap } from '@/map/MachineMap'
import { useNotation } from '@/notation/useNotation'
import { RunBar } from '@/run/RunBar'
import { runString } from '@/run/run'
import { useRun } from '@/run/useRun'
import { buildShareHash } from '@/share/shareCodec'
import { applyShareState, toShareState } from '@/share/shareState'
import { LetterField } from '@/ui/LetterField'
import { isLetter } from '@/ui/letters'
import { Mark } from '@/ui/Mark'
import { fromLink } from '@/ui/link'
import { behind, type Pick, type Which } from './behind'
import { PickTold, RunTold } from './tell'
import './all.css'

const EXAMPLE = { regex: '(a+b)*abb', alphabet: '', testString: 'babb' }

export default function AllThree(): JSX.Element {
  const { glyphs } = useNotation()
  const [link] = useState(() => fromLink(applyShareState))
  const first = link.held ?? EXAMPLE
  const [text, setText] = useRegex(first.regex)
  const [alphabet, setAlphabet] = useState(first.alphabet)
  const [word, setWord] = useState(first.testString)
  const [picked, setPicked] = useState<Pick | null>(null)

  const { made, wrong } = useMemo(
    () => attempt(text, () => {
      const letters = [...alphabet].filter(isLetter)
      return build(text, 'thompson', letters.length > 0 ? new Set(letters) : null)
    }),
    [text, alphabet],
  )
  const built = useLast(made)
  const colours = useMemo(() => lineColours(new Set([...(built?.dfa.machine.alphabet ?? []), ...word])), [built, word])
  const running = useRun(built?.smallest.machine ?? null, word)

  const write = (value: string) => {
    setText(value)
    setAlphabet('')
    setPicked(null)
  }
  const pick = (which: Which) => (id: string) => {
    running.stop()
    setPicked(picked?.which === which && picked.id === id ? null : { which, id })
  }
  const start = () => {
    setPicked(null)
    running.start()
  }
  const same = toShareState({ regex: text, alphabet, testString: word, constructionMethod: 'thompson', shouldMinimize: true, useLetterNames: true })

  return (
    <main className="page all">
      <header className="all-head">
        <h1>The NFA, the DFA and the smallest DFA of one regex, reading the same string.</h1>
        <p>Pick a state to see what it is in the other two.</p>
      </header>
      {link.broken && <p role="alert">That link didn’t survive the trip, so here’s the usual example.</p>}
      <div className="all-inputs" data-picked={picked ? '' : undefined}>
        <section>
          <LetterField
            id="regex" label="Regular expression" size="medium" value={text} onChange={write} colours={colours} hint={EXAMPLE.regex}
            lit={built && picked?.which === 'nfa' ? pieceOf(built, picked.id) : undefined} wrongAt={wrong?.at} describedBy="regex-note"
          />
          <p id="regex-note" role="status">{wrong?.message}</p>
          <p className="all-link"><Link to={`/${buildShareHash(same)}`}>Build these one step after another</Link></p>
        </section>
        {built && <RunBar word={word} onWord={setWord} running={{ ...running, start }} names={built.smallest.names} colours={colours} lambda={glyphs.empty} />}
      </div>
      {built && (
        <div className="all-machines" data-stale={made ? undefined : ''} inert={!made}>
          <Three {...{ built, text, word, picked, pick, colours, running }} lambda={glyphs.empty} />
        </div>
      )}
    </main>
  )
}

interface ThreeProps {
  built: Built
  text: string
  word: string
  picked: Pick | null
  pick: (which: Which) => (id: string) => void
  colours: ReturnType<typeof lineColours>
  running: ReturnType<typeof useRun>
  lambda: string
}

function Three({ built, text, word, picked, pick, colours, running, lambda }: ThreeProps): JSX.Element {
  const runs = useMemo(() => ({
    nfa: runString(built.nfa!.machine, word), dfa: runString(built.dfa.machine, word), smallest: runString(built.smallest.machine, word),
  }), [built, word])
  const together = picked && behind(built, picked)
  const { place, done } = running
  const piece = picked?.which === 'nfa' ? pieceOf(built, picked.id) : undefined
  const rows: { which: Which; name: string; machine: Machine; scale: number }[] = [
    { which: 'nfa', name: 'NFA', machine: built.nfa!, scale: 1 },
    { which: 'dfa', name: 'DFA', machine: built.dfa, scale: 0.82 },
    { which: 'smallest', name: 'Smallest DFA', machine: built.smallest, scale: 0.82 },
  ]
  return (
    <>
      <p className="tell" aria-live="polite">
        {picked
          ? <PickTold built={built} pick={picked} piece={piece ? text.slice(...piece) : null} colours={colours} />
          : <RunTold built={built} word={word} place={place} moment={runs.nfa.moments[place]} dfaState={runs.dfa.moments[place].here[0]} done={done} accepted={runs.nfa.accepted} colours={colours} />}
      </p>
      {rows.map(({ which, name, machine, scale }) => {
        const moment = runs[which].moments[place]
        const states = machine.machine.states.length
        return (
          <section key={which} className="all-row">
            <header>
              <h2>{name}</h2>
              <p>{states === 1 ? '1 state' : `${states} states`}</p>
              <p className="all-answer">{done && !picked && <><Mark yes={runs[which].accepted} /> {runs[which].accepted ? 'Accepts' : 'Rejects'}</>}</p>
            </header>
            <MachineMap
              {...machine} colours={colours} lambda={lambda} label={`${name} with ${states} states`} maxScale={scale}
              here={together ? together[which] : moment.here} riding={together ? [] : moment.used} beat={place}
              onPick={pick(which)} picked={picked?.which === which ? [picked.id] : []}
            />
          </section>
        )
      })}
    </>
  )
}

// The part of the regex an NFA state was made for.
function pieceOf(built: Built, id: string): [number, number] | undefined {
  for (const frame of built.frames) {
    if (frame.stage === 'nfa' && frame.step.addedStates.includes(id)) return frame.step.span
  }
  return undefined
}
