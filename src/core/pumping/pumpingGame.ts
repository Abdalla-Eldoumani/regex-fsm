import type { NonRegularLanguage } from '@/core/pumping/nonRegularLanguages'
import {
  PUMPING_BOUNDS,
  assertPumpedLengthWithin,
} from '@/core/pumping/pumpingBounds'

// The lemma says that a regular language has a p, that every long enough w then has a
// split, and that every i keeps xy^i z in the language. Breaking it turns each of those
// around, so the opponent picks p and the split, and the student picks w and i.

export type Stage = 'pick-p' | 'choose-w' | 'split' | 'choose-i' | 'verdict'

/** w = xyz */
export interface Split {
  x: string
  y: string
  z: string
}

/** One round. A move that hasn't been made yet is null. */
export interface GameState {
  languageId: string
  p: number | null
  w: string | null
  split: Split | null
  i: number | null
  result: { pumped: string; inLanguage: boolean } | null
  stage: Stage
}

export type ValidationResult = { ok: true } | { ok: false; message: string }

export function validateWitness(
  lang: NonRegularLanguage,
  p: number,
  w: string
): ValidationResult {
  if (p > PUMPING_BOUNDS.MAX_P) {
    return { ok: false, message: `p must be at most ${PUMPING_BOUNDS.MAX_P}.` }
  }
  if (w.length > PUMPING_BOUNDS.MAX_WITNESS_LEN) {
    return {
      ok: false,
      message: `The witness must be at most ${PUMPING_BOUNDS.MAX_WITNESS_LEN} characters.`,
    }
  }
  if (!lang.member(w)) {
    return { ok: false, message: 'This word is not in the language.' }
  }
  if (w.length < p) {
    return { ok: false, message: 'The witness is shorter than the pumping length p.' }
  }
  return { ok: true }
}

export function validateSplit(p: number, split: Split): ValidationResult {
  if (split.x.length + split.y.length > p) {
    return { ok: false, message: 'xy is longer than p.' }
  }
  if (split.y.length < 1) {
    return { ok: false, message: 'y must be non-empty.' }
  }
  return { ok: true }
}

/** The opponent's move: a split that no i gets out of, when this witness has one. */
export function chooseWorstSplit(
  lang: NonRegularLanguage,
  p: number,
  w: string
): Split {
  const splits: Split[] = []
  for (let xy = 1; xy <= Math.min(p, w.length); xy++) {
    for (let y = 1; y <= xy; y++) {
      splits.push({ x: w.slice(0, xy - y), y: w.slice(xy - y, xy), z: w.slice(xy) })
    }
  }
  return splits.find(split => findPumpExit(lang.member, split) === null) ?? splits[0] ?? { x: '', y: '', z: w }
}

/** The smallest i that takes xy^i z out of the language, or null when none up to maxI does. */
export function findPumpExit(
  member: (s: string) => boolean,
  split: Split,
  maxI: number = PUMPING_BOUNDS.MAX_I
): number | null {
  const { x, y, z } = split
  for (let i = 0; i <= maxI; i++) {
    assertPumpedLengthWithin(x.length + i * y.length + z.length)
    if (!member(x + y.repeat(i) + z)) return i
  }
  return null
}

/** What to tell the student once they've picked i. */
export function roundMessage(lang: NonRegularLanguage, split: Split, i: number): string {
  const { x, y, z } = split
  if (!lang.member(x + y.repeat(i) + z)) {
    return 'You win this round. A proof needs the same thing for every p and every split.'
  }
  if (findPumpExit(lang.member, split) !== null) {
    return `This one is still in ${lang.label}. Another i gets out.`
  }
  return `No i gets out of this split. With y = ${y} repeated 0 to ${PUMPING_BOUNDS.MAX_I} times, the string stays in ${lang.label}. Try another witness.`
}

/** A whole round with a witness that works, for the student to watch. */
export function playDemoRound(lang: NonRegularLanguage, p: number): GameState {
  const w = lang.witness(p)
  const split = chooseWorstSplit(lang, p, w)
  const i = findPumpExit(lang.member, split)
  const pumped = split.x + split.y.repeat(i ?? 1) + split.z
  return {
    languageId: lang.id,
    p,
    w,
    split,
    i,
    result: { pumped, inLanguage: lang.member(pumped) },
    stage: 'verdict',
  }
}
