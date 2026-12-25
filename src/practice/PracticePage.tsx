import { useEffect, useMemo, useReducer, useRef, useState, type JSX } from 'react'
import { useLocation } from 'react-router-dom'
import { begin, drawingOf, edit, empty, type Action, type Editing } from '@/draw/drawing'
import { lineColours } from '@/map/lines'
import type { NotationMode } from '@/notation/glyphs'
import { useNotation } from '@/notation/useNotation'
import { Letters } from '@/ui/Letters'
import { AskForm } from './AskForm'
import { readHash, type Draft } from './asked'
import { DrawAnswer } from './DrawAnswer'
import { QuestionList } from './QuestionList'
import { QUESTIONS, sentQuestion, type Question } from './questions'
import { RegexAnswer } from './RegexAnswer'
import { keepSolved, readSolved } from './solved'
import { Words } from './Words'
import './practice.css'

const start = ({ broken, exercise }: Question) => begin(broken ? drawingOf(broken) : empty(exercise.alphabet))

// What's been drawn for each question so far, so going to another one and back loses nothing.
type Drawn = Record<string, Editing>
function answer(drawn: Drawn, { question, action }: { question: Question; action: Action }): Drawn {
  return { ...drawn, [question.id]: edit(drawn[question.id] ?? start(question), action) }
}

export default function PracticePage(): JSX.Element {
  // The hash stays in the address, so a question somebody sent survives a reload.
  const { hash } = useLocation()
  const asked = useMemo(() => readHash(hash), [hash])
  return <Practice key={hash} sent={asked ? sentQuestion(asked) : null} notation={asked?.notation} broken={asked === null && hash.startsWith('#q=')} />
}

interface Props {
  sent: Question | null
  notation?: NotationMode
  broken: boolean
}

function Practice({ sent, notation, broken }: Props): JSX.Element {
  const { glyphs: { empty: lambda }, setMode } = useNotation()
  const [questions] = useState(sent ? [sent, ...QUESTIONS] : QUESTIONS)
  const [solved, setSolved] = useState(readSolved)
  const [{ id, by }, open] = useState<{ id: string; by: 'link' | 'list' | 'next' }>(() => {
    const first = sent ?? QUESTIONS.find(q => !solved.has(q.id)) ?? QUESTIONS[0]
    return { id: first.id, by: 'link' }
  })
  const [drawn, dispatch] = useReducer(answer, {})
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [draft, setDraft] = useState<Draft>({ type: 'dfa', text: '', answer: '', alphabet: '' })

  // A question is shown in the notation of whoever set it, and can be switched after that.
  const wanted = useRef(notation)
  useEffect(() => {
    if (wanted.current) setMode(wanted.current)
    wanted.current = undefined
  }, [setMode])

  const question = questions.find(q => q.id === id)
  const untouched = useMemo(() => question && start(question), [question])
  const next = questions.find(q => q.id !== id && !solved.has(q.id))
  const shared = {
    lambda,
    onRight: () => {
      const now = new Set(solved).add(id)
      setSolved(now)
      keepSolved(new Set([...now].filter(done => done !== sent?.id)))
    },
    onNext: next && (() => open({ id: next.id, by: 'next' })),
  }

  return (
    <main className="page practice">
      <QuestionList questions={questions} solved={solved} id={id} onOpen={id => open({ id, by: 'list' })} />
      {question && untouched ? (
        <div className="practice-question" key={id}>
          {broken && by === 'link' && <p role="alert">That link didn’t survive the trip, so here are the usual questions.</p>}
          <Heading question={question} focus={by === 'next'} />
          {question.exercise.type === 'regex'
            ? <RegexAnswer {...shared} question={question} text={typed[id] ?? ''} onText={text => setTyped({ ...typed, [id]: text })} />
            : <DrawAnswer {...shared} question={question} editing={drawn[id] ?? untouched} first={untouched.now} dispatch={action => dispatch({ question, action })} />}
        </div>
      ) : <AskForm draft={draft} onDraft={setDraft} />}
    </main>
  )
}

const KIND = { dfa: 'a DFA', nfa: 'an NFA', regex: 'a regex' }

function Heading({ question: { text, sent, hint, exercise: { type, alphabet } }, focus }: { question: Question; focus: boolean }): JSX.Element {
  const colours = lineColours(alphabet)
  const title = useRef<HTMLHeadingElement>(null)
  // "Next question" goes away with the old question, and would take the keyboard with it.
  useEffect(() => {
    if (focus) title.current?.focus()
  }, [focus])
  return (
    <>
      <h1 ref={title} tabIndex={-1} dir="auto">{sent ? text : <Words text={text} colours={colours} />}</h1>
      {sent && (
        <p>
          Somebody sent you this one. Answer it with {KIND[type]} over{' '}
          {alphabet.map((l, i) => <span key={l}>{i === 0 ? '' : i === alphabet.length - 1 ? ' and ' : ', '}<Letters text={l} colours={colours} /></span>)}.
        </p>
      )}
      {hint && (
        <details>
          <summary>Hint</summary>
          <p><Words text={hint} colours={colours} /></p>
        </details>
      )}
    </>
  )
}
