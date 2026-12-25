import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'
import { lettersOf } from '@/build/machines'
import type { ChallengeType } from '@/core/challenges/types'
import { parse } from '@/core/regex/parser'
import type { NotationMode } from '@/notation/glyphs'
import { isLetter } from '@/ui/letters'

// A question somebody set, small enough to travel in a link.
export interface Asked {
  type: ChallengeType
  text: string
  answer: string
  letters: string
  notation: NotationMode
}

// The form a question is written in. No alphabet means the letters in the answer.
export type Draft = Pick<Asked, 'type' | 'text' | 'answer'> & { alphabet: string }

const VERSION = 1
const LONGEST = { text: 300, answer: 200, letters: 12 }
// A tiny link can unpack into megabytes, so its length is checked while it's still packed.
const LONGEST_HASH = 4000

export function askedIn({ type, text, answer, alphabet }: Draft, notation: NotationMode): Asked {
  const letters = [...new Set([...(alphabet.trim() || answer)].filter(isLetter))].sort().join('')
  return { type, text: text.trim(), answer, letters, notation }
}

export function hashOf(asked: Asked): string {
  return `#q=${compressToEncodedURIComponent(JSON.stringify({ v: VERSION, ...asked }))}`
}

// Anybody can write one of these by hand, so every field is checked and nothing is mended.
export function readHash(hash: string): Asked | null {
  if (!hash.startsWith('#q=') || hash.length > LONGEST_HASH) return null
  try {
    const doc: unknown = JSON.parse(decompressFromEncodedURIComponent(hash.slice(3)))
    if (typeof doc !== 'object' || doc === null) return null
    const { v, type, text, answer, letters, notation } = doc as Record<string, unknown>
    if (v !== VERSION) return null
    if (type !== 'dfa' && type !== 'nfa' && type !== 'regex') return null
    if (notation !== 'course' && notation !== 'textbook') return null
    if (typeof text !== 'string' || typeof answer !== 'string' || typeof letters !== 'string') return null
    const asked = { type, text, answer, letters, notation } as const
    return problem(asked) === null ? asked : null
  } catch {
    return null
  }
}

// What's missing from a question, or null when it can be asked.
export function problem({ text, answer, letters }: Pick<Asked, 'text' | 'answer' | 'letters'>): string | null {
  if (text.trim() === '') return 'Write the question first.'
  if (text.length > LONGEST.text) return `Keep the question to ${LONGEST.text} characters or fewer.`
  if (answer.length > LONGEST.answer) return `Keep the regex to ${LONGEST.answer} characters or fewer.`
  let used: Set<string>
  try {
    used = lettersOf(parse(answer))
  } catch (error) {
    if (error instanceof Error) return error.message
    throw error
  }
  const alphabet = [...letters]
  if (alphabet.length === 0) return 'Give the alphabet at least one letter.'
  if (alphabet.length > LONGEST.letters) return `Keep the alphabet to ${LONGEST.letters} letters or fewer.`
  if (new Set(alphabet).size < alphabet.length || !alphabet.every(isLetter)) return 'Give the alphabet each letter once.'
  const stranger = [...used].find(c => !letters.includes(c))
  return stranger === undefined ? null : `${stranger} is in the regex and not in the alphabet.`
}
