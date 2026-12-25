import { fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { NONREGULAR_LANGUAGES } from '@/core/pumping/nonRegularLanguages'
import { TOLD } from '@/pumping/languages'
import Pumping from '@/pumping/Pumping'
import { letItRun, openPage, told } from './openPage'

const WW = /Any string, written twice/
const BACKWARDS = /the same backwards/
const turns = () => screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent)
const last = () => told('.turns li:last-child')

function play(language: RegExp, string: string, times?: number) {
  openPage(<Pumping />)
  fireEvent.click(screen.getByRole('radio', { name: language }))
  fireEvent.change(screen.getByRole('textbox'), { target: { value: string } })
  fireEvent.click(screen.getByRole('button', { name: 'Hand it over' }))
  if (times !== undefined) fireEvent.click(screen.getByRole('radio', { name: String(times) }))
}

test('eight a’s are a bad pick for ww, so the site wins and says why', () => {
  play(WW, 'aaaaaaaa', 3)
  expect(turns()).toContain('The site wins')
  expect(turns()).not.toContain('You win')
  expect(last()).toContain('That doesn’t make the language regular.')
  for (const times of [0, 2, 4]) {
    fireEvent.click(screen.getByRole('radio', { name: String(times) }))
    expect(turns()).toContain('The site wins')
  }
})

test('a string of a’s is a bad pick for palindromes, and a b in the middle fixes it', () => {
  play(BACKWARDS, 'aaaaaaaaa', 2)
  expect(turns()).toContain('The site wins')
  fireEvent.click(screen.getByRole('button', { name: 'Pick another string' }))
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'aaaabaaaa' } })
  fireEvent.click(screen.getByRole('button', { name: 'Hand it over' }))
  fireEvent.click(screen.getByRole('radio', { name: '2' }))
  expect(turns()).toContain('You win')
})

test('a string that works wins the round, and the page says one round isn’t a proof', () => {
  play(WW, 'aaaabaaaab', 2)
  expect(turns()).toContain('You win')
  expect(last()).toContain('A proof needs a string for every p, and it has to beat every cut.')
})

test('going around once changes nothing, so nobody wins', () => {
  play(WW, 'aaaabaaaab', 1)
  expect(turns()).toHaveLength(5)
  expect(last()).toContain('Once is the string you picked.')
})

test.each([
  ['aabb', 'aabb isn’t in the language. Its halves are aa and bb.'],
  ['aba', 'an odd number can’t be one string twice'],
  ['aa', 'shorter than 4 letters'],
])('%s is refused with the reason', (string, reason) => {
  play(WW, string)
  expect(told('#string-note')).toContain(reason)
  expect(screen.queryByText('Pick how many times it goes around.')).toBeNull()
})

test('the example strings are the shortest ones in each language', () => {
  for (const { id, member, alphabet } of NONREGULAR_LANGUAGES) {
    const { first } = TOLD[id]
    const found = ['']
    for (const word of found) if (word.length < 6) for (const letter of alphabet) found.push(word + letter)
    expect(first, id).toEqual(found.filter(member).slice(0, first.length))
  }
})

describe('watching a round', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  test.each([/just as many b’s/, WW, BACKWARDS])('it wins for %s', language => {
    openPage(<Pumping />)
    fireEvent.click(screen.getByRole('radio', { name: language }))
    fireEvent.click(screen.getByRole('button', { name: 'Watch it played' }))
    letItRun(4)
    expect(turns()).toContain('You win')
  })
})
