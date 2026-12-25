// Far above any example in class, and small enough that a pumped string stays short.
export const PUMPING_BOUNDS = Object.freeze({
  MAX_P: 50,
  MAX_WITNESS_LEN: 200,
  MAX_I: 20,
  MAX_PUMPED_LEN: 4000,
} as const)

/** Call it with the length before building the string, so a huge one is never made. */
export function assertPumpedLengthWithin(len: number): void {
  if (len > PUMPING_BOUNDS.MAX_PUMPED_LEN) {
    throw new Error('Pumped string is too large to build here.')
  }
}
