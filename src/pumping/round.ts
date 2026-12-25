import type { NonRegularLanguage } from '@/core/pumping/nonRegularLanguages'
import { chooseWorstSplit, findPumpExit, validateWitness, type Split } from '@/core/pumping/pumpingGame'

// Every call into the rules of the game is here.

export interface Cut extends Split {
  // A number of times round that takes the string out of the language. Null when the
  // string stays in however often y repeats, so the site can't lose.
  breaksAt: number | null
}

export const allowed = (language: NonRegularLanguage, p: number, word: string): boolean => validateWitness(language, p, word).ok

export function cutUp(language: NonRegularLanguage, p: number, word: string): Cut {
  const measure = (split: Split): Cut => ({ ...split, breaksAt: findPumpExit(language.member, split) })
  const best = measure(chooseWorstSplit(language, p, word))
  if (best.breaksAt === null) return best
  // Even the best cut loses, so any of them will do. This one has all three parts in it.
  return measure({ x: word.slice(0, 1), y: word.slice(1, 3), z: word.slice(3) })
}

export const goRound = ({ x, y, z }: Split, times: number): string => x + y.repeat(times) + z
