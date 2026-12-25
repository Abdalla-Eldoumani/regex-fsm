export interface State {
  id: string
  label?: string
}

export interface Transition {
  from: string
  to: string
  symbol: string | null
}

export interface NFA {
  states: State[]
  transitions: Transition[]
  startState: string
  acceptStates: string[]
  alphabet: Set<string>
}

export interface DFA {
  states: State[]
  transitions: Transition[]
  startState: string
  acceptStates: string[]
  alphabet: Set<string>
}

export type Automaton = NFA | DFA

// A DFA can take 2^n states for an NFA with n, so every construction has a limit. Half a
// machine that looks finished would be worse than none, so it throws.
export class TooLargeError extends Error {
  readonly kind = 'too-large' as const

  constructor(
    public readonly reason: 'state-cap' | 'time-budget' | 'parser-depth',
    public readonly limit: number,
    /** How far it got. */
    public readonly partial?: { states: number }
  ) {
    super(
      reason === 'state-cap'
        ? `This automaton is too large to render here (exceeded ${limit} states).`
        : reason === 'time-budget'
          ? `This automaton is too large to render here (construction exceeded ${limit} ms).`
          : `This pattern is too large to render here (nesting exceeded ${limit}).`
    )
    this.name = 'TooLargeError'
  }
}

// Nobody can read a drawing with more than 256 states anyway.
export const BOUNDS = Object.freeze({
  MAX_DFA_STATES: 256,
  TIME_BUDGET_MS: 2000,
  MAX_PARSE_DEPTH: 300,
} as const)
