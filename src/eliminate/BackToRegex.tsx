import { useDeferredValue, useMemo, useState, type JSX, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { build, nameByRow } from '@/build/machines'
import { attempt, useLast, useRegex } from '@/build/useRegex'
import type { Automaton } from '@/core/automata/types'
import { parse } from '@/core/regex/parser'
import { formatRegex } from '@/notation/format'
import { rowLayout, rowOrder } from '@/map/layout'
import { lineColours } from '@/map/lines'
import { MachineMap } from '@/map/MachineMap'
import { useNotation } from '@/notation/useNotation'
import { buildShareHash, type ShareState } from '@/share/shareCodec'
import { toShareState } from '@/share/shareState'
import { LetterField } from '@/ui/LetterField'
import { Letters } from '@/ui/Letters'
import { fromLink } from '@/ui/link'
import { StageLine } from '@/ui/StageLine'
import { shoot, type Shot } from './maps'
import { READY } from './ready'
import { END, extremes, letters, MOST, START, takeOut, useful, type Label, type Round, type TakenOut } from './takeOut'
import { SetUpTold, WayTold, type Words } from './tell'
import { Ways } from './Ways'
import './eliminate.css'

interface Source {
  // The same in both notations, so switching between them doesn't start over.
  id: string
  machine: Automaton
  names: ReadonlyMap<string, string>
  about: ReactNode
}

const EXAMPLE = '(a+b)*abb'

function drawn(state: ShareState): string | Automaton {
  if (state.kind === 'regex') return state.src
  return { states: state.states, transitions: state.transitions, startState: state.start, acceptStates: state.accept, alphabet: new Set(state.alphabet) }
}

export default function BackToRegex(): JSX.Element {
  const [link] = useState(() => fromLink(drawn))
  const [text, setText] = useRegex(typeof link.held === 'string' ? link.held : link.held ? '' : EXAMPLE)
  // A machine that didn't come from the field, from the link or the list.
  const [given, give] = useState<Source | null>(() => (link.held && typeof link.held !== 'string' ? { ...own(link.held), id: 'link', about: 'This is the machine from your link.' } : null))

  const { made, wrong } = useMemo(() => attempt(text, () => {
    const { machine } = build(text, 'thompson', null).smallest
    return { id: formatRegex(parse(text), 'course'), machine, names: nameByRow(machine), text }
  }), [text])
  const typed = useLast(made)
  const colours = useMemo(() => lineColours((given ?? typed)?.machine.alphabet ?? []), [given, typed])
  const source: Source | null = given ?? (typed && { ...typed, about: <>This is the smallest DFA for <Letters text={typed.text} colours={colours} />.</> })

  return (
    <main className="page eliminate">
      <h1>Take a machine apart, state after state, until a regex is all that’s left</h1>
      {link.broken && <p role="alert">That link didn’t survive the trip, so here’s the usual example.</p>}
      <div className="eliminate-from">
        <div>
          <LetterField
            id="regex" label="Start from the smallest DFA of a regex" size="medium" value={text} onChange={value => { setText(value); give(null) }}
            colours={colours} wrongAt={given ? undefined : wrong?.at} describedBy="regex-note"
          />
          <p id="regex-note" className="eliminate-note" role="status">{given ? '' : wrong?.message}</p>
        </div>
        <div className="eliminate-ready">
          <p>or from a machine that accepts</p>
          {READY.map(({ accepts, machine }) => (
            <button
              key={accepts} type="button" aria-pressed={given?.machine === machine}
              onClick={() => { setText(''); give({ ...own(machine), id: accepts, about: `This machine accepts ${accepts}.` }) }}
            >
              {accepts}
            </button>
          ))}
        </div>
      </div>
      {source && (
        <div className="eliminate-machine" data-stale={given || made ? undefined : ''} inert={!given && !made}>
          <Elimination key={source.id} source={source} />
        </div>
      )}
    </main>
  )
}

function own(machine: Automaton): Pick<Source, 'machine' | 'names'> {
  return { machine, names: new Map(machine.states.map(s => [s.id, s.label ?? s.id])) }
}

function Elimination({ source: { machine, names, about } }: { source: Source }): JSX.Element {
  const { format, glyphs } = useNotation()
  const colours = useMemo(() => lineColours(machine.alphabet), [machine])
  const words: Words = { name: id => names.get(id) ?? id, format: regex => format(regex).replace(/ /g, ''), colours }
  const states = useMemo(() => {
    const matter = useful(machine)
    return rowOrder(machine).filter(id => matter.has(id))
  }, [machine])

  const map = <MachineMap model={rowLayout(machine)} colours={colours} names={names} label="The machine" lambda={glyphs.empty} maxScale={1.2} />
  if (states.length === 0) {
    return <><p className="tell">{about} It rejects every string, and the regex for that is ∅.</p>{map}</>
  }
  if (states.length > MOST) {
    return <><p className="tell">{about} It has {states.length} states to take out. With that many the regex can run to thousands of letters, so this page stops at {MOST}.</p>{map}</>
  }
  return <Rounds machine={machine} states={states} about={about} words={words} lambda={glyphs.empty} />
}

interface RoundsProps {
  machine: Automaton
  states: string[]
  about: ReactNode
  words: Words
  lambda: string
}

// Step 0 is the machine and step 1 adds the two ends. Then every state takes two steps,
// one to see what goes through it and one without it.
function Rounds({ machine, states, about, words, lambda }: RoundsProps): JSX.Element {
  const { name, format, colours } = words
  const [order, setOrder] = useState(states)
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [way, setWay] = useState(0)

  const taken = useMemo(() => takeOut(machine, order), [machine, order])
  const dropped = machine.states.map(state => state.id).filter(id => !states.includes(id))
  // The two ends have no letter. The arrow and the second ring say which is which.
  const names = new Map([[START, ''], [END, ''], ...machine.states.map(({ id }): [string, string] => [id, name(id)])])
  const shots = shoot(taken, states, format)
  const last = 2 * order.length + 1
  const step = Math.min(at, last)
  const gone = step < 2 ? 0 : Math.floor((step - 1) / 2)
  const leaving = step >= 2 && step % 2 === 0
  const round = step < 2 ? null : taken.rounds[leaving ? gone : gone - 1]
  const shown = round ? Math.min(way, round.ways.length - 1) : 0

  const go = (n: number) => {
    setAt(n)
    setWay(0)
  }
  const pick = (id: string) => {
    setPlaying(false)
    if (leaving && round?.state === id) return go(step + 1)
    const before = order.slice(0, gone)
    setOrder([...before, id, ...order.slice(gone).filter(other => other !== id)])
    go(2 * gone + 2)
  }
  const use = (next: string[]) => {
    setPlaying(false)
    setOrder(next)
    go(last)
  }

  return (
    <>
      <StageLine
        label="Step" value={step} onChange={go} playing={playing} onPlay={setPlaying} again="Start over"
        stops={[{ label: 'Machine', at: 0 }, ...order.map((id, i) => ({ label: order.length > 5 ? name(id) : `${name(id)} out`, at: 2 * i + 3 }))]}
        valueText={round ? `${name(round.state)} ${leaving ? 'goes next' : 'is out'}` : `Step ${step} of ${last}`}
      />
      <p className="tell" aria-live="polite">
        {step === 0 && <>{about} Press Play, or pick the state that should go first.</>}
        {step === 1 && <SetUpTold dropped={dropped} joined={taken.before.find(l => l.regex.type === 'union')?.regex ?? null} words={words} />}
        {round && step < last && <WayTold way={round.ways[shown]} state={round.state} gone={!leaving} words={words} />}
        {step === last && 'Only the new start and the new end are left, and the label between them is the regex.'}
      </p>
      <MachineMap
        key={step === last ? 'answer' : 'map'}
        model={step === 0 ? rowLayout(machine) : shots[gone].model} names={names} colours={colours} lambda={lambda} maxScale={step === 0 ? 1.2 : 1.05}
        label={step === 0 ? 'The machine' : step === last ? 'Only the start and the end are left' : 'The machine with regexes on its lines'}
        here={leaving ? [round!.state] : []} about={leaving ? path(shots[gone], round!, shown) : undefined}
        onPick={step === last ? undefined : pick} still={[START, END, ...dropped]}
      />
      <OrderLine order={order} taken={taken} machine={machine} states={states} words={words} onUse={use} open={step < last} />
      {step === last && <Answer taken={taken} machine={machine} words={words} />}
      {round && step < last && <Ways round={round} picked={shown} onPick={setWay} cut={cutShort(shots[gone], leaving ? null : round.ways.map(w => `${w.from} ${w.to}`))} words={words} />}
    </>
  )
}

// The lines that one way through the leaving state uses, and the one it joins.
function path({ labels }: Shot, { state, ways }: Round, way: number): number[] {
  const { from, to } = ways[way]
  const on = (l: Label) => (l.from === from && (l.to === state || l.to === to)) || (l.from === state && (l.to === state || l.to === to))
  return labels.flatMap((l, i) => (on(l) ? [i] : []))
}

// Labels the map had no room for, unless the table shows them anyway.
function cutShort({ model, labels }: Shot, inTable: string[] | null) {
  const cut = new Set(model.signs.filter(s => s.symbols.some(symbol => symbol?.endsWith('…'))).flatMap(s => s.routes))
  return labels.filter((l, i) => cut.has(i) && !inTable?.includes(`${l.from} ${l.to}`))
}

interface OrderProps {
  order: string[]
  taken: TakenOut
  machine: Automaton
  states: string[]
  words: Words
  onUse: (order: string[]) => void
  // While there are still states to pick.
  open: boolean
}

function OrderLine({ order, taken, machine, states, words, onUse, open }: OrderProps): JSX.Element {
  // Trying every order takes a moment, so it waits until the page is drawn.
  const later = useDeferredValue<Automaton | null>(machine, null)
  const ends = useMemo(() => later && extremes(later, states), [later, states])
  const here = letters(taken.answer)
  return (
    <div className="eliminate-order">
      <p>
        In the order {order.map(words.name).join(', ')} the regex comes to <b>{here === 1 ? '1 letter' : `${here} letters`}</b>.
        {ends && ends.shortest.letters === ends.longest.letters ? ' It’s the same in every order.' : open && order.length > 1 && ' Pick a state on the map to change the order.'}
      </p>
      {ends && ends.shortest.letters < ends.longest.letters && (
        <>
          <button type="button" onClick={() => onUse(ends.shortest.order)}>The shortest order gives {ends.shortest.letters}</button>
          <button type="button" onClick={() => onUse(ends.longest.order)}>The longest gives {ends.longest.letters}</button>
        </>
      )}
    </div>
  )
}

function Answer({ taken: { answer }, machine, words: { format, colours } }: { taken: TakenOut; machine: Automaton; words: Words }): JSX.Element {
  const text = format(answer)
  const open = toShareState({ regex: text, alphabet: [...machine.alphabet].join(''), testString: '', constructionMethod: 'thompson', shouldMinimize: true, useLetterNames: true })
  return (
    <section className="eliminate-answer" data-long={text.length > 40 ? '' : undefined}>
      <Letters text={text} colours={colours} />
      <Link className="button" to={`/${buildShareHash(open)}`}>Open it on the Build page</Link>
    </section>
  )
}
