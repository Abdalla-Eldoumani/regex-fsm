import { BOUNDS, TooLargeError } from '../automata/types'

/** Stops a construction that would freeze the tab. Call it after counting a new state. */
export function assertWithinBounds(
  count: number,
  deadlineMs: number,
  startedAt: number
): void {
  if (count > BOUNDS.MAX_DFA_STATES) {
    throw new TooLargeError('state-cap', BOUNDS.MAX_DFA_STATES, { states: count })
  }

  if (performance.now() - startedAt > deadlineMs) {
    throw new TooLargeError('time-budget', deadlineMs, { states: count })
  }
}

export { BOUNDS }
