import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import BackToRegex from '@/eliminate/BackToRegex'
import { buildShareHash, decodeShareState } from '@/share/shareCodec'
import { goToStep, openPage, told, wordsOver } from './openPage'

const station = (name: string) => screen.getByRole('button', { name: `State ${name}` })
const answer = () => told('.eliminate-answer .letters')
const stops = () => [...document.querySelectorAll('.stage-line li')].map(li => li.textContent)

// The answers only use union, star and brackets, which JavaScript can match by itself.
const matcher = (regex: string) => new RegExp(`^(?:${regex.replace(/\+/g, '|').replace(/λ/g, '')})$`)

function takeOut(...states: string[]) {
  for (const state of states) {
    fireEvent.click(station(state))
    expect(told()).toContain(`${state} goes next.`)
    fireEvent.click(station(state))
  }
}

test.each([['A', 'B', 'C'], ['C', 'B', 'A'], ['B', 'A', 'C']])('taking out %s, %s, then %s leaves a regex for the same strings', (...order) => {
  openPage(<BackToRegex />)
  fireEvent.click(screen.getByRole('button', { name: 'binary numbers that divide by 3' }))
  takeOut(...order)
  expect(stops()).toEqual(['Machine', ...order.map(state => `${state} out`)])

  const regex = matcher(answer())
  const wrong = wordsOver('01', 9).filter(word => regex.test(word) !== (parseInt(word || '0', 2) % 3 === 0))
  expect(wrong).toEqual([])
})

test('a machine from the Draw page opens here, without the state that leads nowhere', () => {
  const move = (from: string, to: string, symbol: string | null) => ({ from, to, symbol })
  openPage(<BackToRegex />, buildShareHash({
    v: 1, kind: 'automaton', alphabet: ['a', 'b'], start: 'X', accept: ['Y'],
    states: ['X', 'Y', 'Z', 'W'].map(id => ({ id })),
    transitions: [move('X', 'Y', 'a'), move('Y', 'Z', null), move('Z', 'X', 'b'), move('Y', 'W', 'a')],
  }))
  expect(told()).toContain('the machine from your link')
  goToStep(1)
  expect(told()).toContain('W can’t lead to an accepting state')
  takeOut('X', 'Y', 'Z')

  const regex = matcher(answer())
  expect(wordsOver('ab', 7).filter(word => regex.test(word))).toEqual(['a', 'aba', 'ababa', 'abababa'])
})

test('the answer opens on the Build page', () => {
  openPage(<BackToRegex />)
  goToStep(9)
  const [, state] = screen.getByRole('link', { name: 'Open it on the Build page' }).getAttribute('href')!.split('#s=')
  expect(decodeShareState(state)).toMatchObject({ kind: 'regex', src: answer(), alphabet: ['a', 'b'] })
})

test('Enter picks a state and a second Enter takes it out', async () => {
  const user = userEvent.setup()
  openPage(<BackToRegex />)
  station('C').focus()
  await user.keyboard('{Enter}')
  expect(told()).toContain('C goes next.')
  expect(station('C')).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(told()).toContain('C is out.')
})
