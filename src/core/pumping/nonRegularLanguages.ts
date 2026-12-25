// No automaton can stand for these languages, so each one is a function that says whether
// a string is in it.
export interface NonRegularLanguage {
  id: string
  label: string
  definition: string
  alphabet: ReadonlySet<string>
  member: (s: string) => boolean
  /** A word of at least p letters that breaks however it's cut. */
  witness: (p: number) => string
}

function leadingRun(s: string, ch: string, from: number): number {
  let i = from
  while (i < s.length && s[i] === ch) i++
  return i - from
}

export const anbn: NonRegularLanguage = {
  id: 'an-bn',
  label: 'aⁿbⁿ',
  definition: '{ aⁿbⁿ : n ≥ 0 }',
  alphabet: new Set(['a', 'b']),
  member: (s: string): boolean => {
    const aCount = leadingRun(s, 'a', 0)
    const bCount = leadingRun(s, 'b', aCount)
    return aCount === bCount && aCount + bCount === s.length
  },
  witness: (p: number): string => `${'a'.repeat(p)}${'b'.repeat(p)}`,
}

export const ww: NonRegularLanguage = {
  id: 'ww',
  label: 'ww',
  definition: '{ uu : u ∈ Σ* }',
  alphabet: new Set(['a', 'b']),
  member: (s: string): boolean => {
    if (s.length % 2 !== 0) return false
    const m = s.length / 2
    return s.slice(0, m) === s.slice(m)
  },
  // Without the b's this would be a run of a's, and taking y = aa keeps that in ww.
  witness: (p: number): string => `${'a'.repeat(p)}b${'a'.repeat(p)}b`,
}

export const anbncn: NonRegularLanguage = {
  id: 'an-bn-cn',
  label: 'aⁿbⁿcⁿ',
  definition: '{ aⁿbⁿcⁿ : n ≥ 0 }',
  alphabet: new Set(['a', 'b', 'c']),
  member: (s: string): boolean => {
    const aCount = leadingRun(s, 'a', 0)
    const bCount = leadingRun(s, 'b', aCount)
    const cCount = leadingRun(s, 'c', aCount + bCount)
    return (
      aCount === bCount &&
      bCount === cCount &&
      aCount + bCount + cCount === s.length
    )
  },
  witness: (p: number): string =>
    `${'a'.repeat(p)}${'b'.repeat(p)}${'c'.repeat(p)}`,
}

export const NONREGULAR_LANGUAGES: readonly NonRegularLanguage[] = [
  anbn,
  ww,
  anbncn,
]
