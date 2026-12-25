import { fireEvent, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import Combine from '@/combine/Combine'
import { goToStep, openPage, told, type, wordsOver } from './openPage'

const choose = (name: RegExp) => fireEvent.click(screen.getByRole('radio', { name }))

// What the page lists as the shortest strings the machine accepts.
const accepted = () => [...document.querySelector('.tries dd')!.querySelectorAll('.sr-only')].map(e => e.textContent)
const shortest = (wanted: (word: string) => boolean) => wordsOver('ab', 7).filter(wanted).slice(0, 6).map(w => w || 'λ')

const first = (word: string) => word.endsWith('ab')
const second = (word: string) => [...word].filter(c => c === 'a').length % 2 === 0

test.each([
  [/in both/, (w: string) => first(w) && second(w)],
  [/in either one/, (w: string) => first(w) || second(w)],
  [/only in the first/, (w: string) => first(w) && !second(w)],
  [/in exactly one/, (w: string) => first(w) !== second(w)],
  [/not in the first/, (w: string) => !first(w)],
])('strings that are %s', (how, wanted) => {
  openPage(<Combine />)
  type('First regular expression', '(a+b)*ab')
  type('Second regular expression', '(b+ab*a)*')
  choose(how)
  expect(accepted()).toEqual(shortest(wanted))
})

test('each step says where both halves go', () => {
  openPage(<Combine />)
  goToStep(0)
  expect(told()).toContain('so the first pair is A1.')
  goToStep(1)
  expect(told()).toBe('From A1, reading a goes to B and 2, so B2 is new.')
  goToStep(2)
  expect(told()).toBe('From A1, reading b goes to A and 1. A1 is already there.')
})

test('the complement fills in the missing moves before it swaps', () => {
  openPage(<Combine />)
  choose(/not in the first/)
  type('Regular expression', 'a*')
  expect(accepted()).toEqual([])

  type('Other letters in the alphabet', 'b')
  expect(accepted()).toEqual(shortest(w => w.includes('b')))
  goToStep(0)
  expect(document.querySelectorAll('.map-station')).toHaveLength(1)
  goToStep(1)
  expect(document.querySelectorAll('.map-station')).toHaveLength(2)
  expect(told()).toContain('The missing ones all go to a dead state, B.')

  type('Regular expression', '(a+b)*')
  goToStep(1)
  expect(told()).toContain('nothing to add')
})

test('too many pairs get a sentence and not a crash', () => {
  openPage(<Combine />)
  type('First regular expression', `(${'a'.repeat(17)})*`)
  type('Second regular expression', `(${'a'.repeat(19)})*`)
  expect(screen.getByRole('alert')).toHaveTextContent('too large')
})
