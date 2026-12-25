import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import DrawPage from '@/draw/DrawPage'
import { NotationProvider } from '@/notation/NotationContext'
import { saveCurrent } from '@/share/savedLibrary'
import { buildShareHash, decodeShareState, type AutomatonShareDoc, type RegexShareDoc } from '@/share/shareCodec'
import { says } from './says'

function open(hash = '') {
  history.replaceState(null, '', `/editor${hash}`)
  return render(<MemoryRouter><NotationProvider><DrawPage /></NotationProvider></MemoryRouter>)
}

const cell = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name })

// Ends in ab, with a spare state that does the same as A.
const doc: AutomatonShareDoc = {
  v: 1, kind: 'automaton', states: [{ id: 'A' }, { id: 'B' }, { id: 'C' }, { id: 'D' }], alphabet: ['a', 'b'],
  transitions: [
    { from: 'A', to: 'B', symbol: 'a' }, { from: 'A', to: 'D', symbol: 'b' },
    { from: 'B', to: 'B', symbol: 'a' }, { from: 'B', to: 'C', symbol: 'b' },
    { from: 'C', to: 'B', symbol: 'a' }, { from: 'C', to: 'D', symbol: 'b' },
    { from: 'D', to: 'B', symbol: 'a' }, { from: 'D', to: 'D', symbol: 'b' },
  ],
  start: 'A', accept: ['C'],
}

beforeEach(() => {
  sessionStorage.clear()
  localStorage.clear()
})

describe('drawing on the map', () => {
  it('draws a move between two picked states, and undo takes it back', async () => {
    const user = userEvent.setup()
    open()
    expect(says('This is a DFA.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Add a state' }))
    expect(says('C has no move on a or b')).toBeInTheDocument()

    screen.getByRole('button', { name: 'State B' }).focus()
    await user.keyboard('{Enter}')
    expect(says('Now pick the state it goes to')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'State C' }))
    await user.click(within(screen.getByRole('group', { name: 'Letters' })).getByRole('button', { name: 'a' }))
    expect(cell('B on a').value).toBe('A, C')
    expect(says('This is an NFA, because B has two moves on a')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(says('Pick a state to draw a move from it.')).toBeInTheDocument()
    await user.keyboard('{Control>}z{/Control}')
    expect(cell('B on a').value).toBe('A')
    await user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}')
    expect(cell('B on a').value).toBe('A, C')
  })
})

describe('the table', () => {
  it('says which name has no state, and keeps it', async () => {
    const user = userEvent.setup()
    open()
    await user.clear(cell('A on a'))
    await user.type(cell('A on a'), 'B, Q')
    await user.tab()
    expect(cell('A on a').value).toBe('B, Q')
    expect(says('A goes to Q on a, but no state is called Q.')).toBeInTheDocument()
  })
})

describe('links', () => {
  it('opens the machine a link holds, and passes the same one on', () => {
    open(buildShareHash(doc))
    expect(cell('B on b').value).toBe('C')
    expect(screen.getByRole('checkbox', { name: 'C accepts' })).toBeChecked()
    expect(location.hash).toBe('')

    const next = screen.getByRole('link', { name: 'Turn it into a regex' }).getAttribute('href')!
    expect(next).toMatch(/^\/n2r#s=/)
    expect(decodeShareState(next.slice('/n2r#s='.length))).toEqual(doc)
  })

  it('shows a name from the link when the state has one', () => {
    open(buildShareHash({ ...doc, states: [{ id: 'A', label: 'go' }, ...doc.states.slice(1)] }))
    expect(cell('Name of go').value).toBe('go')
  })

  it('says so when a link is broken', () => {
    open('#s=nonsense')
    expect(screen.getByRole('alert')).toHaveTextContent('didn’t survive')
    expect(says('This is a DFA.')).toBeInTheDocument()
  })
})

describe('the saved list', () => {
  it('opens a machine here, and a regex on the page for one', async () => {
    // jsdom can't scroll.
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    vi.stubGlobal('scrollTo', () => {})
    const user = userEvent.setup()
    const regex: RegexShareDoc = {
      v: 1, kind: 'regex', src: 'a*', alphabet: [],
      options: { constructionMethod: 'thompson', shouldMinimize: true, useLetterNames: true, testString: '' },
    }
    saveCurrent('ends in ab', doc)
    saveCurrent('a star', regex)
    history.replaceState(null, '', '/editor')
    const Regex = () => <p>{useLocation().hash}</p>
    render(
      <MemoryRouter initialEntries={['/editor']}>
        <NotationProvider>
          <Routes><Route path="/editor" element={<DrawPage />} /><Route path="/" element={<Regex />} /></Routes>
        </NotationProvider>
      </MemoryRouter>
    )
    await user.click(screen.getByRole('button', { name: 'ends in ab' }))
    expect(cell('B on b').value).toBe('C')
    await user.click(screen.getByRole('button', { name: 'a star' }))
    expect(screen.getByText(buildShareHash(regex))).toBeInTheDocument()
  })
})

describe('making it smaller', () => {
  it('merges the states nothing tells apart', async () => {
    const user = userEvent.setup()
    open(buildShareHash(doc))
    await user.click(screen.getByRole('button', { name: 'Make it smaller' }))
    expect(says('4 states became 3.')).toBeInTheDocument()
    expect(cell('AD on b').value).toBe('AD')
    await user.click(screen.getByRole('button', { name: 'Make it smaller' }))
    expect(says('already as small as')).toBeInTheDocument()
  })
})
