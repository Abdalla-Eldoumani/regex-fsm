import { act, fireEvent, render, screen } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { NotationProvider } from '@/notation/NotationContext'

// Opens a page the way a visitor does, with a shared link in the address bar if there is one.
export function openPage(page: ReactElement, hash = '') {
  history.replaceState(null, '', `/${hash}`)
  localStorage.clear()
  return render(<MemoryRouter><NotationProvider>{page}</NotationProvider></MemoryRouter>)
}

export const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

export const goToStep = (step: number) => fireEvent.change(screen.getByRole('slider', { name: 'Step' }), { target: { value: String(step) } })

// The sentence about the current step, with each run of letters read out once.
export function told(selector = '.tell'): string {
  const copy = document.querySelector(selector)!.cloneNode(true) as HTMLElement
  copy.querySelectorAll('[aria-hidden]').forEach(e => e.remove())
  return copy.textContent!.replace(/\s+/g, ' ').trim()
}

// The names in the filled states of a map.
export const filled = (map: HTMLElement) => [...map.querySelectorAll('[data-here] text')].map(t => t.textContent)

// Needs fake timers. One beat for each act, because the next beat is only set once React has drawn.
export function letItRun(beats = 20) {
  for (let i = 0; i < beats; i++) act(() => void vi.advanceTimersByTime(2300))
}

export function wordsOver(letters: string, longest: number): string[] {
  const words = ['']
  for (const word of words) {
    if (word.length === longest) break
    for (const letter of letters) words.push(word + letter)
  }
  return words
}
