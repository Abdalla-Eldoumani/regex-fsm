import { buildAvoidanceDFA, buildNotEndsWithDFA, buildNotStartsWithDFA } from '@/core/algorithms/avoidance'
import { nfaToRegex } from '@/core/algorithms/gnfa'
import type { DFA } from '@/core/automata/types'
import type { RegexNode } from '@/core/regex/ast'
import { parse } from '@/core/regex/parser'

// "Strings over ab that end with abb", for people who know the language they want
// and not yet the regex.

export interface Kind {
  id: string
  text: string
  needs: 'word' | 'letter' | 'number'
  regex: (letters: string[], value: string) => RegexNode
}

const any = (letters: string[]) => `(${letters.join(' + ')})`

function without(build: (word: string, letters: Set<string>) => { dfa: DFA }) {
  return (letters: string[], word: string) => {
    const regex = nfaToRegex(build(word, new Set(letters)).dfa).regex
    if (regex === null) throw new Error('No string fits that.')
    return regex
  }
}

function parity(odd: boolean) {
  return (letters: string[], x: string) => {
    const others = letters.filter(l => l !== x)
    const rest = others.length > 0 ? `${any(others)}*` : ''
    const pair = `${x}${rest}${x}`
    const even = others.length > 0 ? `(${others.join(' + ')} + ${pair})*` : `(${pair})*`
    return parse(odd ? `${rest}${x}${even}` : even)
  }
}

export const KINDS: Kind[] = [
  { id: 'contain', text: 'contain', needs: 'word', regex: (l, w) => parse(`${any(l)}*${w}${any(l)}*`) },
  { id: 'start', text: 'start with', needs: 'word', regex: (l, w) => parse(`${w}${any(l)}*`) },
  { id: 'end', text: 'end with', needs: 'word', regex: (l, w) => parse(`${any(l)}*${w}`) },
  { id: 'not-contain', text: 'don’t contain', needs: 'word', regex: without(buildAvoidanceDFA) },
  { id: 'not-start', text: 'don’t start with', needs: 'word', regex: without(buildNotStartsWithDFA) },
  { id: 'not-end', text: 'don’t end with', needs: 'word', regex: without(buildNotEndsWithDFA) },
  { id: 'even', text: 'have an even number of', needs: 'letter', regex: parity(false) },
  { id: 'odd', text: 'have an odd number of', needs: 'letter', regex: parity(true) },
  { id: 'multiple', text: 'have a length divisible by', needs: 'number', regex: (l, n) => parse(`(${any(l).repeat(Number(n))})*`) },
  { id: 'length', text: 'have a length of exactly', needs: 'number', regex: (l, n) => parse(any(l).repeat(Number(n))) },
]

// What's wrong with the sentence, or null when it can be written.
export function problem(kind: Kind, letters: string[], value: string): string | null {
  if (letters.length === 0) return 'Give the alphabet at least one letter.'
  if (kind.needs === 'number') return /^[1-9]$/.test(value) ? null : 'Pick a number from 1 to 9.'
  if (value === '') return kind.needs === 'letter' ? 'Pick a letter.' : 'Type the string it’s about.'
  if (kind.needs === 'letter' && value.length !== 1) return 'Pick one letter.'
  const stranger = [...value].find(c => !letters.includes(c))
  return stranger === undefined ? null : `${stranger} isn’t in the alphabet.`
}
