import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import AllThree from '@/all/AllThree'
import { buildShareHash, decodeShareState } from '@/share/shareCodec'
import { filled, letItRun, openPage, told, type } from './openPage'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

const map = (name: RegExp) => screen.getByRole('group', { name })
const pick = (name: RegExp, state: string) => fireEvent.click(within(map(name)).getByRole('button', { name: `State ${state}` }))
const inOrder = (names: (string | null)[]) => names.map(Number).sort((a, b) => a - b)

test('a picked state fills what it stands for in the other two machines', () => {
  openPage(<AllThree />)

  pick(/^Smallest DFA/, 'AC')
  expect(filled(map(/^DFA/)).sort()).toEqual(['A', 'C'])
  expect(inOrder(filled(map(/^NFA/)))).toEqual([0, 2, 3, 4, 5, 6, 7, 8])
  expect(told()).toBe('AC stands for A and C, and those stand for the sets {0, 2, 4, 6, 7, 8} and {0, 2, 3, 4, 5, 7, 8} of the NFA.')

  pick(/^NFA/, '13')
  expect(filled(map(/^DFA/))).toEqual(['E'])
  expect(filled(map(/^Smallest DFA/))).toEqual(['E'])
})

test('all three give the same answer, and it is the right one', () => {
  openPage(<AllThree />)
  for (const word of ['abb', 'ab', '', 'babaabb', 'abba', 'abc']) {
    type('String to try', word)
    letItRun()
    const answer = word.endsWith('abb') ? 'Accepts' : 'Rejects'
    expect(screen.getAllByText(/^\s*(Accepts|Rejects)$/).map(e => e.textContent!.trim()), word).toEqual([answer, answer, answer])
  }
})

test('a link opens its regex here, and the way to the Build page takes it along', () => {
  const options = { constructionMethod: 'thompson', shouldMinimize: true, useLetterNames: true, testString: 'acb' } as const
  openPage(<AllThree />, buildShareHash({ v: 1, kind: 'regex', src: 'a(b+c)*', alphabet: ['a', 'b', 'c', 'd'], options }))
  expect(screen.getByLabelText('Regular expression')).toHaveValue('a(b+c)*')

  const [, state] = screen.getByRole('link', { name: 'Build these one step after another' }).getAttribute('href')!.split('#s=')
  expect(decodeShareState(state)).toMatchObject({ src: 'a(b+c)*', alphabet: ['a', 'b', 'c', 'd'], options: { testString: 'acb' } })
})
