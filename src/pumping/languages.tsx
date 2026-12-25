import type { ReactNode } from 'react'
import { Powers, Word } from './Word'

const count = (word: string, letter: string) => {
  const n = [...word].filter(c => c === letter).length
  return n === 1 ? `1 ${letter}` : `${n || 'no'} ${letter}’s`
}

const inOrder = (word: string) => [...word].every((letter, i) => i === 0 || word[i - 1] <= letter)

export interface Told {
  name: ReactNode
  says: string
  first: string[]
  // Why a string is in the language, or isn't.
  why: (word: string) => ReactNode
  // The string that wins for every p and every cut, and the reason.
  proof: ReactNode
}

export const TOLD: Record<string, Told> = {
  'an-bn': {
    name: <Powers text="a^b^" power="n" />,
    says: 'Some a’s, then just as many b’s.',
    first: ['', 'ab', 'aabb', 'aaabbb'],
    why: word => (inOrder(word) ? `It has ${count(word, 'a')} and ${count(word, 'b')}.` : 'It has an a after a b.'),
    proof: <><Powers text="a^b^" power="p" /> does. Its first p letters are all a’s, so y is only a’s, and another round gives more a’s than b’s.</>,
  },
  ww: {
    name: 'ww',
    says: 'Any string, written twice.',
    first: ['', 'aa', 'bb', 'aaaa', 'abab', 'baba'],
    why: word => {
      if (word.length % 2 === 1) return `It has ${word.length} letters, and an odd number can’t be one string twice.`
      const [left, right] = [word.slice(0, word.length / 2), word.slice(word.length / 2)]
      return left === right ? <>It’s <Word text={left} />, twice.</> : <>Its halves are <Word text={left} /> and <Word text={right} />.</>
    },
    proof: <><Powers text="a^ba^b" power="p" /> does. Its first p letters are all a’s, so y is only a’s, and another round changes the first half and not the second.</>,
  },
  palindromes: {
    name: 'palindromes',
    says: 'Any string that’s the same backwards.',
    first: ['', 'a', 'b', 'aa', 'bb', 'aaa', 'aba'],
    why: word => {
      const back = [...word].reverse()
      const at = [...word].findIndex((letter, i) => letter !== back[i])
      if (at === -1) return 'It’s the same backwards.'
      return at === 0 ? <>It starts with <Word text={word[0]} /> and ends with <Word text={back[0]} />.</> : <>Letter {at + 1} is <Word text={word[at]} />, and from the back it’s <Word text={back[at]} />.</>
    },
    proof: <><Powers text="a^ba^" power="p" /> does. Its first p letters are all a’s, so y is only a’s, and another round gives more a’s before the b than after it.</>,
  },
}
