import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { compressToEncodedURIComponent } from 'lz-string'
import { MemoryRouter } from 'react-router-dom'
import { NotationProvider } from '@/notation/NotationContext'
import { askedIn, hashOf, readHash, type Asked } from '@/practice/asked'
import PracticePage from '@/practice/PracticePage'
import { says } from './says'

const open = (hash = '') =>
  render(<MemoryRouter initialEntries={[`/challenges${hash}`]}><NotationProvider><PracticePage /></NotationProvider></MemoryRouter>)

const pick = (group: string, name: string) => {
  const section = screen.getByRole('heading', { name: group }).closest('section')!
  return userEvent.click(within(section).getByRole('button', { name }))
}
const checkIt = () => userEvent.click(screen.getByRole('button', { name: 'Check it' }))

const asked: Asked = { type: 'regex', text: 'No two b in a row', answer: '(a+ba)*(b+λ)', letters: 'ab', notation: 'textbook' }

beforeEach(() => localStorage.clear())

describe('an answer that is drawn', () => {
  it('gets the shortest string it gets wrong, then a tick that is there next time', async () => {
    const user = userEvent.setup()
    const page = open()
    await pick('Find the bug', 'ends in ab')
    await checkIt()
    expect(says('It gets this one wrong')).toBeInTheDocument()
    expect(says('aab')).toBeInTheDocument()
    expect(says('It ends in A, so your machine rejects it. It should accept it.')).toBeInTheDocument()

    const wrong = screen.getByRole('textbox', { name: 'B on a' })
    await user.clear(wrong)
    await user.type(wrong, 'B')
    expect(says('It gets this one right now')).toBeInTheDocument()
    expect(screen.queryByText('answered')).toBeNull()

    await checkIt()
    expect(says('Right. It accepts exactly those strings.')).toBeInTheDocument()
    page.unmount()
    open()
    expect(screen.getAllByText('answered')).toHaveLength(1)
  })

  it('isn’t right when the question asks for a DFA and it is an NFA', async () => {
    const user = userEvent.setup()
    open()
    const write = (name: string, text: string) => user.type(screen.getByRole('textbox', { name }), text)
    await user.click(screen.getByRole('button', { name: 'Add a state' }))
    await user.click(screen.getByRole('button', { name: 'Add a state' }))
    await write('A on a', 'A, B')
    await write('A on b', 'A')
    await write('B on b', 'C')
    await user.click(screen.getByRole('checkbox', { name: 'C accepts' }))
    await checkIt()
    expect(says('the question asks for a DFA. This is an NFA, because A has two moves on a.')).toBeInTheDocument()
    expect(screen.queryByText('answered')).toBeNull()
  })

  it('waits while another question is open', async () => {
    const user = userEvent.setup()
    open()
    await user.click(screen.getByRole('button', { name: 'Add a state' }))
    await pick('Draw an NFA', 'starts with a')
    expect(screen.queryByRole('button', { name: 'State B' })).toBeNull()
    await pick('Draw a DFA', 'ends in ab')
    expect(screen.getByRole('button', { name: 'State B' })).toBeInTheDocument()
  })
})

describe('an answer that is a regex', () => {
  it('gets a string it leaves out, and a string it lets in', async () => {
    const user = userEvent.setup()
    open()
    await pick('Write a regex', 'ends in b')
    await user.type(screen.getByRole('textbox', { name: 'Your regex' }), 'ab')
    await checkIt()
    expect(says('so your regex rejects it. It should accept it.')).toBeInTheDocument()
    await user.clear(screen.getByRole('textbox', { name: 'Your regex' }))
    await user.type(screen.getByRole('textbox', { name: 'Your regex' }), '(a+b)*')
    await checkIt()
    expect(says('λ')).toBeInTheDocument()
    expect(says('so your regex accepts it. It should reject it.')).toBeInTheDocument()
  })
})

describe('a regex that can’t be compared', () => {
  it('names the letter the question doesn’t have, and what is missing', async () => {
    const user = userEvent.setup()
    open()
    await pick('Write a regex', 'ends in b')
    const field = screen.getByRole('textbox', { name: 'Your regex' })
    await user.type(field, '(a+b)*b+c')
    await checkIt()
    expect(says('c isn’t one of the letters in the question.')).toBeInTheDocument()
    await user.clear(field)
    await user.type(field, '(a+b')
    await checkIt()
    expect(says('A closing bracket is missing.')).toBeInTheDocument()
  })
})

describe('a question in a link', () => {
  it('is asked as it was written, in the notation it was written in, and checked', async () => {
    const user = userEvent.setup()
    open(hashOf(asked))
    expect(screen.getByRole('heading', { level: 1, name: asked.text })).toBeInTheDocument()
    expect(localStorage.getItem('regex-fsm:notation-mode')).toBe('textbook')
    await user.type(screen.getByRole('textbox', { name: 'Your regex' }), '(a|b)*')
    await checkIt()
    expect(says('bb')).toBeInTheDocument()
    await user.clear(screen.getByRole('textbox', { name: 'Your regex' }))
    await user.type(screen.getByRole('textbox', { name: 'Your regex' }), '(b|ε)(a|ab)*')
    await checkIt()
    expect(says('Right.')).toBeInTheDocument()
  })

  it('is the question that went into it', () => {
    expect(readHash(hashOf(asked))).toEqual(asked)
  })

  const pack = (doc: unknown) => `#q=${compressToEncodedURIComponent(JSON.stringify(doc))}`
  it.each([
    ['is cut short', hashOf(asked).slice(0, -20)],
    ['is longer than a question', `#q=${'A'.repeat(5000)}`],
    ['has another version', pack({ v: 2, ...asked })],
    ['asks for something else', pack({ v: 1, ...asked, type: 'essay' })],
    ['has no text', pack({ v: 1, ...asked, text: ' ' })],
    ['has text that isn’t text', pack({ v: 1, ...asked, text: ['a'] })],
    ['has an answer that can’t be read', pack({ v: 1, ...asked, answer: '(a' })],
    ['has a letter that isn’t in its alphabet', pack({ v: 1, ...asked, letters: 'a' })],
    ['has an alphabet of words', pack({ v: 1, ...asked, letters: 'a b' })],
    ['has a notation nobody uses', pack({ v: 1, ...asked, notation: 'constructor' })],
    ['isn’t an object', pack(null)],
  ])('is refused when it %s', (_, hash) => {
    expect(readHash(hash)).toBeNull()
  })

  it('has the letters of its regex when nobody gives an alphabet', () => {
    expect(askedIn({ type: 'dfa', text: 'x', answer: '(b+a)*\\#', alphabet: '' }, 'course').letters).toBe('#ab')
  })

  it('leaves the usual questions when it is broken', () => {
    open('#q=nonsense')
    expect(screen.getByRole('alert')).toHaveTextContent('didn’t survive')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Draw a DFA')
  })
})

describe('setting a question', () => {
  it('keeps what was typed while another question is open, and gives a link that asks it', async () => {
    const user = userEvent.setup()
    open()
    await user.click(screen.getByRole('button', { name: 'Set your own question' }))
    expect(says('Write the question first.')).toBeInTheDocument()
    await user.type(screen.getByRole('textbox', { name: 'The question' }), asked.text)
    await user.type(screen.getByRole('textbox', { name: 'The answer, as a regex' }), asked.answer)
    await user.click(screen.getByRole('radio', { name: 'a regex' }))
    await pick('Write a regex', 'ends in b')
    await user.click(screen.getByRole('button', { name: 'Set your own question' }))
    await user.click(screen.getByRole('button', { name: 'Copy the link' }))
    const link = new URL(await navigator.clipboard.readText())
    expect(link.pathname).toBe('/challenges')
    expect(readHash(link.hash)).toEqual({ ...asked, notation: 'course' })
  })
})
