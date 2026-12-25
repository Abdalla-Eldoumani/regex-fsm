import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'
import { BOUNDS } from '@/core/automata/types'

// One format for links and for saved machines. Anybody can write a link, so decoding returns
// null at the first thing that isn't right and never throws.

export const SHARE_VERSION = 1 as const

// Two million letters fit in a link of 3,423, so the limit is on the text before it's
// unpacked. A machine with 256 states takes about 5,500.
export const MAX_ENCODED_LENGTH = 16_384

const MAX_REGEX_SRC_LENGTH = 4096
const MAX_TEST_STRING_LENGTH = 4096
const MAX_ALPHABET_SIZE = BOUNDS.MAX_DFA_STATES

const CONSTRUCTION_METHODS = ['thompson', 'asu', 'brzozowski'] as const
type ConstructionMethod = (typeof CONSTRUCTION_METHODS)[number]

/** What was typed. The machines are built from it again. */
export interface RegexShareDoc {
  v: typeof SHARE_VERSION
  kind: 'regex'
  src: string
  alphabet: string[]
  options: {
    constructionMethod: ConstructionMethod
    shouldMinimize: boolean
    useLetterNames: boolean
    testString: string
  }
}

/** A machine somebody drew. A λ-move has the symbol null. */
export interface AutomatonShareDoc {
  v: typeof SHARE_VERSION
  kind: 'automaton'
  states: { id: string; label?: string }[]
  alphabet: string[]
  transitions: { from: string; to: string; symbol: string | null }[]
  start: string
  accept: string[]
}

export type ShareState = RegexShareDoc | AutomatonShareDoc

export function encodeShareState(state: ShareState): string {
  return compressToEncodedURIComponent(JSON.stringify(state))
}

export function buildShareHash(state: ShareState): string {
  return `#s=${encodeShareState(state)}`
}

export function decodeShareState(raw: string): ShareState | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_ENCODED_LENGTH) {
    return null
  }

  // It returns null for garbage, though its types don't say so.
  let json: string | null
  try {
    json = decompressFromEncodedURIComponent(raw)
  } catch {
    return null
  }
  if (json === null || json === '') return null

  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return null
  }

  return validateShareState(parsed)
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function validateShareState(x: unknown): ShareState | null {
  if (typeof x !== 'object' || x === null) return null
  const o = x as Record<string, unknown>
  if (o.v !== SHARE_VERSION) return null

  if (o.kind === 'regex') return validateRegexDoc(o)
  if (o.kind === 'automaton') return validateAutomatonDoc(o)
  return null
}

function validateRegexDoc(o: Record<string, unknown>): RegexShareDoc | null {
  if (typeof o.src !== 'string' || o.src.length > MAX_REGEX_SRC_LENGTH) return null
  if (!isStringArray(o.alphabet) || o.alphabet.length > MAX_ALPHABET_SIZE) return null
  if (typeof o.options !== 'object' || o.options === null) return null
  const opt = o.options as Record<string, unknown>
  if (!CONSTRUCTION_METHODS.includes(opt.constructionMethod as ConstructionMethod)) return null
  if (typeof opt.shouldMinimize !== 'boolean') return null
  if (typeof opt.useLetterNames !== 'boolean') return null
  if (typeof opt.testString !== 'string' || opt.testString.length > MAX_TEST_STRING_LENGTH) {
    return null
  }

  return {
    v: SHARE_VERSION,
    kind: 'regex',
    src: o.src,
    alphabet: o.alphabet,
    options: {
      constructionMethod: opt.constructionMethod as ConstructionMethod,
      shouldMinimize: opt.shouldMinimize,
      useLetterNames: opt.useLetterNames,
      testString: opt.testString,
    },
  }
}

function validateAutomatonDoc(o: Record<string, unknown>): AutomatonShareDoc | null {
  if (!isStringArray(o.alphabet)) return null
  if (typeof o.start !== 'string') return null
  if (!isStringArray(o.accept)) return null
  if (!Array.isArray(o.states) || !Array.isArray(o.transitions)) return null

  const states: { id: string; label?: string }[] = []
  for (const s of o.states) {
    if (typeof s !== 'object' || s === null) return null
    const sr = s as Record<string, unknown>
    if (typeof sr.id !== 'string') return null
    if (sr.label !== undefined && typeof sr.label !== 'string') return null
    states.push(sr.label === undefined ? { id: sr.id } : { id: sr.id, label: sr.label })
  }

  const transitions: { from: string; to: string; symbol: string | null }[] = []
  for (const t of o.transitions) {
    if (typeof t !== 'object' || t === null) return null
    const tr = t as Record<string, unknown>
    if (typeof tr.from !== 'string' || typeof tr.to !== 'string') return null
    if (!(tr.symbol === null || typeof tr.symbol === 'string')) return null
    transitions.push({ from: tr.from, to: tr.to, symbol: tr.symbol })
  }

  if (states.length > BOUNDS.MAX_DFA_STATES) return null
  if (o.alphabet.length > MAX_ALPHABET_SIZE) return null
  if (transitions.length > BOUNDS.MAX_DFA_STATES * (o.alphabet.length + 1)) return null
  if (o.accept.length > states.length) return null

  // Every state and letter that's mentioned has to be on its list.
  const ids = new Set(states.map((s) => s.id))
  const alpha = new Set(o.alphabet)
  if (!ids.has(o.start)) return null
  for (const a of o.accept) if (!ids.has(a)) return null
  for (const t of transitions) {
    if (!ids.has(t.from) || !ids.has(t.to)) return null
    if (t.symbol !== null && !alpha.has(t.symbol)) return null
  }

  return {
    v: SHARE_VERSION,
    kind: 'automaton',
    states,
    alphabet: o.alphabet,
    transitions,
    start: o.start,
    accept: o.accept,
  }
}
