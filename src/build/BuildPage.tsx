import { useMemo, useRef, useState, type JSX } from 'react'
import { lineColours } from '@/map/lines'
import { useNotation } from '@/notation/useNotation'
import { parse } from '@/core/regex/parser'
import { formatRegex } from '@/notation/format'
import { RunBar } from '@/run/RunBar'
import { Timetable } from '@/run/Timetable'
import { Tries } from '@/run/Tries'
import { useRun } from '@/run/useRun'
import { applyShareState, toShareState, type AppShareFields } from '@/share/shareState'
import type { ShareState } from '@/share/shareCodec'
import { Keep } from '@/ui/Keep'
import { LetterField } from '@/ui/LetterField'
import { StageLine } from '@/ui/StageLine'
import { TransitionTable } from '@/ui/TransitionTable'
import { fromLink } from '@/ui/link'
import { Maps } from './Maps'
import { build, type Built, type Machine, type Method } from './machines'
import { Options } from './Options'
import { Sentence } from './Sentence'
import { tell } from './tell'
import './build.css'

const EXAMPLE: AppShareFields = {
  regex: '(a+b)*abb', alphabet: '', testString: 'babb',
  constructionMethod: 'thompson', shouldMinimize: true, useLetterNames: true,
}

type Attempt = { built: Built; wrong: null } | { built: null; wrong: { message: string; at?: number } }

function attempt(text: string, method: Method, alphabet: string): Attempt {
  if (text.trim() === '') return { built: null, wrong: { message: '' } }
  const letters = [...new Set([...alphabet].filter(c => c.trim() !== '' && c !== ','))].sort()
  try {
    return { built: build(text, method, letters.length > 0 ? new Set(letters) : null), wrong: null }
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return { built: null, wrong: { message: error.message, at: (error as { position?: number }).position } }
  }
}

function rewrite(text: string, mode: Parameters<typeof formatRegex>[1]): string {
  try {
    return formatRegex(parse(text), mode).replace(/ /g, '')
  } catch {
    return text
  }
}

export default function BuildPage(): JSX.Element {
  const { glyphs, mode } = useNotation()
  const [link] = useState(() => fromLink(applyShareState))
  const first = link.held ?? EXAMPLE
  const [text, setText] = useState(first.regex)
  const [method, setMethod] = useState<Method>(first.constructionMethod)
  const [alphabet, setAlphabet] = useState(first.alphabet)
  const [word, setWord] = useState(first.testString)
  // Null follows the last stop, so a new regex always opens finished.
  const [at, setAt] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const maps = useRef<HTMLDivElement>(null)

  const [writtenIn, setWrittenIn] = useState(mode)
  if (writtenIn !== mode) {
    setWrittenIn(mode)
    setText(rewrite(text, mode))
  }

  const { built: now, wrong } = useMemo(() => attempt(text, method, alphabet), [text, method, alphabet])
  // Half a regex isn't one yet, so the last machine stays, dimmed, until the next one is ready.
  const [built, keepBuilt] = useState(now)
  if (now && now !== built) keepBuilt(now)
  const colours = useMemo(() => lineColours(new Set([...(built?.dfa.machine.alphabet ?? []), ...word])), [built, word])

  const last = built ? built.frames.length - 1 : 0
  const step = Math.min(at ?? last, last)
  const frame = built?.frames[step] ?? { stage: 'regex' as const }
  const stop = built?.stops.find(s => s.at === step)?.label
  const machine: Machine | null = !built ? null : stop === 'NFA' ? built.nfa : stop === 'DFA' ? built.dfa : stop === 'Smallest DFA' ? built.smallest : null

  const running = useRun(machine?.machine ?? null, word, playing)
  const nfaRun = useRun(stop === 'DFA' ? built?.nfa?.machine ?? null : null, word, true)

  const write = (value: string) => {
    setText(value)
    setAt(null)
    setPlaying(false)
  }
  const open = (state: ShareState) => {
    const held = applyShareState(state)
    if (!held) return
    write(held.regex)
    setMethod(held.constructionMethod)
    setAlphabet(held.alphabet)
    setWord(held.testString)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <main className="page build">
      <h1>Type a regular expression and get the smallest machine that accepts the same strings</h1>
      {link.broken && <p role="alert">That link didn’t survive the trip, so here’s the usual example.</p>}
      <section>
        <LetterField
          id="regex" label="Regular expression" bare value={text} onChange={write} colours={colours} hint={EXAMPLE.regex}
          lit={frame.stage === 'nfa' && stop === undefined ? frame.step.span : undefined} wrongAt={wrong?.at} describedBy="regex-note"
        />
        <p id="regex-note" className="build-note" role="status">{wrong?.message}</p>
        <div className="build-help">
          <Sentence onUse={write} />
          <Options method={method} onMethod={m => { setMethod(m); setAt(null) }} alphabet={alphabet} onAlphabet={setAlphabet} />
        </div>
      </section>

      {built && (
        <div className="build-machine" data-stale={now ? undefined : ''} inert={!now}>
          <StageLine label="Step" stops={built.stops} value={step} onChange={setAt} playing={playing} onPlay={setPlaying} valueText={stop ?? `Step ${step} of ${last}`} />
          <p className="tell" aria-live="polite">{tell(frame, { built, text, colours, lambda: glyphs.empty })}</p>
          <div className="build-maps" ref={maps}>
            <Maps
              built={built} frame={frame} stop={stop} colours={colours} lambda={glyphs.empty}
              moment={running.moment} nfaMoment={nfaRun.run?.moments[running.place] ?? null} place={running.place}
            />
          </div>
          {machine && <RunBar word={word} onWord={setWord} running={running} names={machine.names} colours={colours} lambda={glyphs.empty} many={stop === 'NFA'} />}
          {machine && stop === 'NFA' && running.run && <Timetable machine={machine} word={word} run={running.run} place={running.place} colours={colours} />}
          {machine && (
            <div className="build-below">
              {stop !== 'NFA' && (
                <div className="build-table">
                  <TransitionTable machine={machine} colours={colours} here={running.moment?.here} sets={stop === 'DFA' ? setNames(built) : groupNames(built)} />
                </div>
              )}
              <Tries machine={built.smallest.machine} colours={colours} lambda={glyphs.empty} onTry={setWord} />
              <Keep
                state={toShareState({ regex: text, alphabet, testString: word, constructionMethod: method, shouldMinimize: true, useLetterNames: true })}
                name={text} machine={machine.machine} names={machine.names} map={maps} onOpen={open}
              />
            </div>
          )}
        </div>
      )}
    </main>
  )
}

const numeric = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true })

function setNames({ nfa, sets }: Built): ReadonlyMap<string, string[]> | null {
  return nfa && new Map([...sets].map(([id, set]) => [id, set.map(s => nfa.names.get(s) ?? s).sort(numeric)]))
}

function groupNames({ dfa, groups }: Built): ReadonlyMap<string, string[]> {
  return new Map([...groups].map(([id, set]) => [id, set.map(s => dfa.names.get(s) ?? s).sort(numeric)]))
}
