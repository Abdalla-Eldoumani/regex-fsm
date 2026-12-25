import type { JSX, ReactNode } from 'react'
import type { Machine } from '@/build/machines'
import { About } from '@/draw/About'
import { WALK, type LineColours } from '@/map/lines'
import type { Running } from '@/run/useRun'
import { Letters } from '@/ui/Letters'
import type { Verdict } from './check'
import './verdict.css'

export function Mark({ right }: { right: boolean }): JSX.Element {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={right ? 'M4 13l5 5L20 6' : 'M6 6l12 12M18 6L6 18'} /></svg>
}

interface Props {
  verdict: Verdict | null
  // What a right answer has done.
  right: string
  onCheck: () => void
  onNext?: () => void
  // The machine the wrong string runs on, and how far it is.
  drawn: Machine | null
  running: Running
  // Whose machine it is: "your machine", or "your regex".
  yours: string
  colours: LineColours
  lambda: string
}

export function VerdictPanel({ verdict, right, onCheck, onNext, drawn, running, yours, colours, lambda }: Props): JSX.Element {
  const { going, start, stop } = running
  return (
    <section className="verdict">
      <button type="button" className="button button-main" onClick={onCheck}>Check it</button>
      <div role="status">
        {verdict?.is === 'right' && <h2><Mark right /> Right. {right}</h2>}
        {verdict?.is === 'wrong' && drawn && <Wrong {...verdict} drawn={drawn} running={running} yours={yours} colours={colours} lambda={lambda} />}
        {verdict?.is === 'not a DFA' && drawn && (
          <p>It accepts exactly those strings, but the question asks for a DFA. <About drawn={drawn} colours={colours} lambda={lambda} /></p>
        )}
        {verdict?.is === 'strangers' && (
          <p><Letters text={verdict.letters.join('')} colours={colours} /> {verdict.letters.length === 1 ? 'isn’t one of' : 'aren’t'} the letters in the question.</p>
        )}
        {verdict?.is === 'unreadable' && <p>{verdict.why}</p>}
      </div>
      {verdict?.is === 'right' && onNext && <button type="button" className="button" onClick={onNext}>Next question</button>}
      {verdict?.is === 'wrong' && verdict.word !== '' && <button type="button" className="button" onClick={going ? stop : start}>{going ? 'Stop' : 'Run it again'}</button>}
    </section>
  )
}

type WrongProps = Pick<Props, 'running' | 'yours' | 'colours' | 'lambda'> & { word: string; should: boolean; drawn: Machine }

// The shortest string an answer gets wrong. It stays while somebody mends the machine,
// and says what the machine does with it now.
function Wrong({ word, should, drawn: { machine, names }, running: { run, place }, yours, colours, lambda }: WrongProps): JSX.Element | null {
  if (!run) return null
  const does = run.accepted
  const mended = does === should
  const last = run.moments[run.moments.length - 1].here
  // An NFA accepts because of the states that accept, whatever else it could be in.
  const ends = last.filter(id => !does || machine.acceptStates.includes(id)).map(id => names.get(id) ?? id).sort()
  const stuck = run.moments.findIndex(moment => moment.here.length === 0)
  const before = stuck > 0 ? run.moments[stuck - 1].here : []

  return (
    <>
      <h2><Mark right={mended} /> {mended ? 'It gets this one right now' : 'It gets this one wrong'}</h2>
      <p className="verdict-word">
        <span className="sr-only">{word || lambda}</span>
        <span aria-hidden="true">
          {word === '' ? lambda : [...word].map((letter, i) => (
            <b key={i} style={{ background: colours.get(letter) ?? WALK }} data-read={i < place ? '' : undefined}>{letter}</b>
          ))}
        </span>
      </p>
      <p>
        {ends.length > 0 ? <>It {last.length > 1 ? 'can end' : 'ends'} in {either(ends)}</>
          : before.length === 1 ? <>It gets stuck in <b>{names.get(before[0])}</b>, which has no move on <Letters text={word[stuck - 1]} colours={colours} /></>
          : 'It gets stuck'}, so {yours} {does ? 'accepts' : 'rejects'} it.{' '}
        {mended ? 'Check it again to see about the rest.' : `It should ${should ? 'accept' : 'reject'} it.`}
        {!mended && word !== '' && ' Every shorter string comes out right.'}
      </p>
    </>
  )
}

function either(names: string[]): ReactNode {
  return names.map((name, i) => <span key={name}>{i === 0 ? '' : i === names.length - 1 ? ' or ' : ', '}<b>{name}</b></span>)
}
