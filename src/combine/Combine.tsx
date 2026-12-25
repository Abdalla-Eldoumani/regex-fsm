import { useMemo, useRef, useState, type JSX } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Machine } from '@/build/machines'
import { attempt, useLast, useRegex, type Attempt } from '@/build/useRegex'
import { lineColours, type LineColours } from '@/map/lines'
import { MachineMap } from '@/map/MachineMap'
import { useNotation } from '@/notation/useNotation'
import { RunBar } from '@/run/RunBar'
import { runString, type Moment } from '@/run/run'
import { Tries } from '@/run/Tries'
import { useRun } from '@/run/useRun'
import { buildShareHash, SHARE_VERSION, type AutomatonShareDoc } from '@/share/shareCodec'
import { named } from '@/ui/files'
import { Keep } from '@/ui/Keep'
import { LetterField } from '@/ui/LetterField'
import { isLetter } from '@/ui/letters'
import { StageLine } from '@/ui/StageLine'
import { lettersIn, pairUp, smallest, swap, type Combined, type How, type Paired, type Swapped } from './combine'
import { PairTold, SwapTold } from './tell'
import './combine.css'

const HOWS: { how: How; name: string; course: string; title: (first: string, second: string) => string }[] = [
  { how: 'both', name: 'in both', course: 'intersection', title: (a, b) => `${a} and ${b}` },
  { how: 'either', name: 'in either one', course: 'union', title: (a, b) => `${a} or ${b}` },
  { how: 'first', name: 'only in the first', course: 'difference', title: (a, b) => `${a} but not ${b}` },
  { how: 'one', name: 'in exactly one', course: 'symmetric difference', title: (a, b) => `exactly one of ${a} and ${b}` },
  { how: 'not', name: 'not in the first', course: 'complement', title: a => `not ${a}` },
]

export default function Combine(): JSX.Element {
  const { glyphs } = useNotation()
  const [first, setFirst] = useRegex('(a+b)*ab')
  const [second, setSecond] = useRegex('(b+ab*a)*')
  const [how, setHow] = useState<How>('both')
  const [more, setMore] = useState('')
  const [word, setWord] = useState('abab')
  const [at, setAt] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const maps = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  const one = useMemo(() => attempt(first, () => lettersIn(first)), [first])
  const two = useMemo(() => attempt(second, () => lettersIn(second)), [second])
  const { made, wrong } = useMemo((): Attempt<Combined> => {
    const others = how === 'not' ? [...more].filter(isLetter) : two.made
    if (!one.made || !others) return { made: null, wrong: { message: '' } }
    const letters = new Set([...one.made, ...others])
    return attempt(first, () => {
      const a = smallest(first, letters)
      return how === 'not' ? swap(a) : pairUp(a, smallest(second, letters, true), how)
    })
  }, [first, second, how, more, one, two])
  const combined = useLast(made)
  const colours = useMemo(() => lineColours(new Set([...(combined?.result.machine.alphabet ?? []), ...word])), [combined, word])

  const last = !combined ? 0 : combined.how === 'not' ? 2 : combined.moves.length + 1
  const step = Math.min(at ?? last, last)
  const running = useRun(combined && step === last ? combined.result.machine : null, word, playing)

  const again = <T,>(set: (value: T) => void) => (value: T) => {
    set(value)
    setAt(null)
    setPlaying(false)
  }

  return (
    <main className="page combine">
      <h1>Combine two regular expressions into one machine</h1>
      <div className="combine-fields">
        <div>
          <LetterField id="first" label={how === 'not' ? 'Regular expression' : 'First regular expression'} size="medium" value={first} onChange={again(setFirst)} colours={colours} wrongAt={one.wrong?.at} describedBy="first-note" />
          <p id="first-note" className="combine-note" role="status">{one.wrong?.message}</p>
        </div>
        {how === 'not' ? (
          <LetterField id="more" label="Other letters in the alphabet" size="medium" value={more} onChange={again(setMore)} colours={colours} />
        ) : (
          <div>
            <LetterField id="second" label="Second regular expression" size="medium" value={second} onChange={again(setSecond)} colours={colours} wrongAt={two.wrong?.at} describedBy="second-note" />
            <p id="second-note" className="combine-note" role="status">{two.wrong?.message}</p>
          </div>
        )}
      </div>
      <fieldset className="combine-how">
        <legend>Accept the strings that are</legend>
        {HOWS.map(h => (
          <label key={h.how}>
            <input type="radio" name="how" checked={how === h.how} onChange={() => again(setHow)(h.how)} />
            <span><b>{h.name}</b> {h.course}</span>
          </label>
        ))}
      </fieldset>
      {wrong && wrong.message !== '' && <p role="alert">{wrong.message}</p>}

      {combined && (
        <div className="combine-machines" data-stale={made ? undefined : ''} inert={!made}>
          <StageLine
            label="Step" value={step} onChange={setAt} playing={playing} onPlay={setPlaying}
            stops={combined.how === 'not'
              ? [{ label: 'The machine', at: 0 }, { label: 'Every move', at: 1 }, { label: 'Swapped', at: 2 }]
              : [{ label: 'First pair', at: 0 }, { label: 'Every pair', at: last }]}
            valueText={`Step ${step} of ${last}`}
          />
          <p className="tell" aria-live="polite">
            {combined.how === 'not' ? <SwapTold swapped={combined} step={step} /> : <PairTold paired={combined} step={step} colours={colours} />}
          </p>
          <div className="combine-maps" ref={maps}>
            {combined.how === 'not'
              ? <SwapMap swapped={combined} step={step} colours={colours} lambda={glyphs.empty} moment={running.moment} place={running.place} />
              : <PairMaps paired={combined} step={step} word={word} colours={colours} lambda={glyphs.empty} moment={running.moment} place={running.place} />}
          </div>
          {step === last && (
            <>
              <RunBar word={word} onWord={setWord} running={running} names={combined.result.names} colours={colours} lambda={glyphs.empty} />
              <div className="combine-below">
                <Tries machine={combined.result.machine} colours={colours} lambda={glyphs.empty} onTry={setWord} />
                <Keep
                  state={toShare(combined.result)} path="/editor" map={maps}
                  name={HOWS.find(h => h.how === how)!.title(first, second)}
                  machine={combined.result.machine} names={combined.result.names}
                  onOpen={state => navigate(`/editor${buildShareHash(state)}`)}
                />
              </div>
            </>
          )}
        </div>
      )}
    </main>
  )
}

interface MapsProps {
  step: number
  colours: LineColours
  lambda: string
  moment: Moment | null
  place: number
}

// The two machines above and their pairs below. Each step moves all three.
function PairMaps({ paired, step, word, moment, place, ...shared }: MapsProps & { paired: Paired; word: string }): JSX.Element {
  const { first, second, result, halves, moves } = paired
  const runs = useMemo(() => [runString(first.machine, word), runString(second.machine, word)], [first, second, word])
  const move = moves[step - 1]
  const built = moment !== null
  const id = move?.to ?? result.machine.startState
  const small = [first, second].map((half, i) => ({
    half,
    here: built ? runs[i].moments[place].here : [halves.get(id)![i]],
    riding: built ? runs[i].moments[place].used : move ? [move.halves[i]] : [],
    about: move && [move.halves[i]],
  }))
  return (
    <>
      <div className="combine-halves">
        {small.map(({ half, ...now }, i) => (
          <MachineMap key={i} {...shared} {...half} label={i === 0 ? 'The first machine' : 'The second machine'} maxScale={0.8} {...now} beat={built ? `run ${place}` : step} />
        ))}
      </div>
      <MachineMap
        {...shared} {...result} label={`The pairs, ${result.machine.states.length} states`} maxScale={1.05}
        shown={built ? undefined : { stations: new Set([result.machine.startState, ...moves.slice(0, step).map(m => m.to)]), routes: new Set(moves.slice(0, step).keys()) }}
        here={built ? moment.here : [id]} riding={built ? moment.used : move ? [step - 1] : []} beat={built ? `run ${place}` : step}
      />
    </>
  )
}

function SwapMap({ swapped, step, moment, place, ...shared }: MapsProps & { swapped: Swapped }): JSX.Element {
  const machine = step === 2 ? swapped.result : swapped.first
  return (
    <MachineMap
      {...shared} {...machine} label={step === 2 ? 'The machine with accepting swapped' : 'The machine'} maxScale={1.4} hideDead={step === 0}
      here={moment?.here ?? (step === 1 && swapped.dead ? [swapped.dead] : [])} riding={moment?.used} beat={place}
    />
  )
}

function toShare({ machine, names }: Machine): AutomatonShareDoc {
  const { states, alphabet, transitions, startState, acceptStates } = named(machine, names)
  return { v: SHARE_VERSION, kind: 'automaton', states, alphabet: [...alphabet], transitions, start: startState, accept: acceptStates }
}
