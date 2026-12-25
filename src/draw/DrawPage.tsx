import { useEffect, useMemo, useReducer, useRef, useState, type JSX } from 'react'
import { Link } from 'react-router-dom'
import { lineColours } from '@/map/lines'
import { useNotation } from '@/notation/useNotation'
import { RunBar } from '@/run/RunBar'
import { shortest } from '@/run/shortest'
import { Tries } from '@/run/Tries'
import { useRun } from '@/run/useRun'
import { buildShareHash, decodeShareState, encodeShareState, type ShareState } from '@/share/shareCodec'
import { Keep } from '@/ui/Keep'
import { fromLink } from '@/ui/link'
import { About } from './About'
import { Board } from './Board'
import { begin, edit, empty, machineOf, type Drawing, type Editing } from './drawing'
import { EditTable } from './EditTable'
import { kindOf } from './kind'
import { docOf, drawingIn } from './link'
import { count, dfaOf, smaller } from './smaller'
import { useDrawn } from './useDrawn'
import './draw.css'

// An even number of a.
const EXAMPLE: Drawing = {
  states: [{ id: 's0', name: 'A' }, { id: 's1', name: 'B' }],
  start: 's0', accept: ['s0'], letters: ['a', 'b'], lambda: false,
  moves: [
    { from: 's0', symbol: 'a', to: 's1' }, { from: 's0', symbol: 'b', to: 's0' },
    { from: 's1', symbol: 'a', to: 's0' }, { from: 's1', symbol: 'b', to: 's1' },
  ],
}

const LAST = 'regex-fsm:drawing'

// What this tab had on the map last, so a reload doesn't lose it.
function lastDrawing(): Drawing | null {
  try {
    const held = decodeShareState(sessionStorage.getItem(LAST) ?? '')
    return held && drawingIn(held)
  } catch {
    return null
  }
}

// A link goes on top of what was there, and undo brings that back.
function firstOf(linked: Drawing | null): Editing {
  const last = lastDrawing()
  return last && linked ? edit(begin(last), { type: 'load', drawing: linked }) : begin(linked ?? last ?? EXAMPLE)
}

// Something short to run on it, that it accepts.
function wordFor(drawing: Drawing): string {
  const dfa = dfaOf(machineOf(drawing))
  return (dfa && shortest(dfa, true, 6).pop()) ?? ''
}

const glide = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')

export default function DrawPage(): JSX.Element {
  const { glyphs: { empty: lambda } } = useNotation()
  const [link] = useState(() => fromLink(drawingIn))
  const [editing, dispatch] = useReducer(edit, link.held, firstOf)
  const [word, setWord] = useState(() => wordFor(editing.now))
  // Said about one drawing, so it goes once the drawing changes.
  const [said, say] = useState<{ text: string; of: Drawing } | null>(null)
  const map = useRef<HTMLDivElement>(null)

  const { now } = editing
  const drawn = useDrawn(now)
  const colours = useMemo(() => lineColours(now.letters), [now.letters])
  const dfa = useMemo(() => dfaOf(drawn.machine), [drawn])
  const running = useRun(drawn.machine, word)
  const doc = useMemo(() => docOf(drawn.machine, drawn.names), [drawn])

  useEffect(() => {
    try {
      sessionStorage.setItem(LAST, encodeShareState(doc))
    } catch {
      // Then a reload starts from the example.
    }
  }, [doc])

  const open = (state: ShareState) => {
    const drawing = drawingIn(state)
    if (!drawing) return
    dispatch({ type: 'load', drawing })
    setWord(wordFor(drawing))
    window.scrollTo({ top: 0, behavior: glide() })
  }
  const watch = (word: string) => {
    setWord(word)
    map.current?.scrollIntoView({ block: 'nearest', behavior: glide() })
  }
  const minimize = () => {
    const result = dfa && smaller(drawn, dfa)
    if (result) dispatch({ type: 'load', drawing: result.drawing })
    say({ text: result?.said ?? 'It’s already as small as a DFA for these strings can be.', of: result?.drawing ?? now })
  }

  const words = dfa ? shortest(dfa, true, 4) : []
  const some = words.length > 1 ? words.filter(w => w !== '').slice(0, 3) : words.map(w => w || lambda)
  const title = `${count(now.states.length)}${some.length > 0 ? `, accepts ${some.join(', ')}` : ''}`

  return (
    <main className="page draw">
      <h1>Draw a machine and see what it accepts</h1>
      {link.broken && <p role="alert">That link didn’t survive the trip. Ask for it again, or draw the machine yourself.</p>}
      <p className="tell" aria-live="polite"><About drawn={drawn} colours={colours} lambda={lambda} /></p>
      <div ref={map}>
        <Board editing={editing} dispatch={dispatch} drawn={drawn} colours={colours} lambda={lambda} moment={running.moment} place={running.place}>
          <button type="button" onClick={() => dispatch({ type: 'load', drawing: empty(now.letters) })}>Start empty</button>
        </Board>
      </div>
      <div className="draw-below">
        <EditTable editing={editing} dispatch={dispatch} colours={colours} lambda={lambda} here={running.moment?.here} />
        <div className="draw-side">
          <RunBar word={word} onWord={setWord} running={running} names={drawn.names} colours={colours} lambda={lambda} many={kindOf(drawn.machine).is === 'nfa'} />
          {dfa
            ? <Tries machine={dfa} colours={colours} lambda={lambda} onTry={watch} />
            : <p>As a DFA this would have too many states for this page, so it can’t suggest strings or make it smaller.</p>}
        </div>
        <section className="draw-next">
          <h2>Change it</h2>
          <div className="row">
            <button type="button" className="button" onClick={minimize} disabled={!dfa}>Make it smaller</button>
            <Link to={`/n2r${buildShareHash(doc)}`}>Turn it into a regex</Link>
          </div>
          <p role="status">{said?.of === now && said.text}</p>
        </section>
        <Keep state={doc} path="/editor" name={title} machine={drawn.machine} names={drawn.names} map={map} onOpen={open} />
      </div>
    </main>
  )
}
