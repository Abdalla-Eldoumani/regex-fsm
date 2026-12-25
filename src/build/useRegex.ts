import { useState } from 'react'
import { parse } from '@/core/regex/parser'
import { formatRegex } from '@/notation/format'
import { useNotation } from '@/notation/useNotation'

// The text of a regex field, starting from one in course notation. Switching the
// notation rewrites what's in the field.
export function useRegex(first: string): [string, (text: string) => void] {
  const { mode } = useNotation()
  const [text, setText] = useState(first)
  const [writtenIn, setWrittenIn] = useState<typeof mode>('course')
  if (writtenIn !== mode) {
    setWrittenIn(mode)
    try {
      setText(formatRegex(parse(text), mode).replace(/ /g, ''))
    } catch {
      // Half a regex stays the way it was typed.
    }
  }
  return [text, setText]
}

export interface Wrong {
  message: string
  // Where in the text, when that's known.
  at?: number
}

export type Attempt<T> = { made: T; wrong: null } | { made: null; wrong: Wrong }

export function attempt<T>(text: string, make: () => T): Attempt<T> {
  if (text.trim() === '') return { made: null, wrong: { message: '' } }
  try {
    return { made: make(), wrong: null }
  } catch (error) {
    if (!(error instanceof Error)) throw error
    return { made: null, wrong: { message: error.message, at: (error as { position?: number }).position } }
  }
}

// Half a regex isn't one yet, so the last machine stays until the next one is ready.
export function useLast<T>(now: T | null): T | null {
  const [last, keep] = useState(now)
  if (now !== null && now !== last) keep(now)
  return now ?? last
}
