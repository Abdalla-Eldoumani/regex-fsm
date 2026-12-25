import { describe, it, expect } from 'vitest'
import { anbn, ww, NONREGULAR_LANGUAGES } from '@/core/pumping/nonRegularLanguages'
import {
  findPumpExit,
  chooseWorstSplit,
  roundMessage,
  validateWitness,
  validateSplit,
  playDemoRound,
} from '@/core/pumping/pumpingGame'
import { PUMPING_BOUNDS } from '@/core/pumping/pumpingBounds'
import { allStrings } from '../../utils'

describe('chooseWorstSplit', () => {
  it('beats aaaaaaaa in ww by taking two letters at a time', () => {
    const split = chooseWorstSplit(ww, 4, 'aaaaaaaa')
    expect(split).toEqual({ x: '', y: 'aa', z: 'aaaaaa' })
    expect(findPumpExit(ww.member, split)).toBeNull()
  })

  it('leaves letters in x when that is what it takes', () => {
    const member = (s: string) => /^b(aa)*$/.test(s)
    expect(chooseWorstSplit({ ...ww, member }, 4, 'baaaa')).toEqual({ x: 'b', y: 'aa', z: 'aa' })
  })

  it.each(NONREGULAR_LANGUAGES.map(lang => [lang.label, lang] as const))('has no answer to the witness for %s', (_label, lang) => {
    for (let p = 1; p <= 12; p++) {
      const w = lang.witness(p)
      const split = chooseWorstSplit(lang, p, w)
      expect(split.x + split.y + split.z).toBe(w)
      expect(validateSplit(p, split)).toEqual({ ok: true })
      expect(findPumpExit(lang.member, split)).not.toBeNull()
    }
  })

  it('finds a split that holds whenever there is one', () => {
    for (const w of allStrings('ab', 8).filter(s => s && ww.member(s))) {
      for (let p = 1; p <= w.length; p++) {
        let holds = false
        for (let start = 0; start < p; start++) {
          for (let end = start + 1; end <= p; end++) {
            const pumped = [0, 2, 3, 4, 5].map(i => w.slice(0, start) + w.slice(start, end).repeat(i) + w.slice(end))
            holds ||= pumped.every(ww.member)
          }
        }
        expect(findPumpExit(ww.member, chooseWorstSplit(ww, p, w)) === null, `${w}, p = ${p}`).toBe(holds)
      }
    }
  })
})

describe('findPumpExit', () => {
  it('gives the smallest i that gets out', () => {
    expect(findPumpExit(anbn.member, { x: '', y: 'a', z: 'aaabbbb' })).toBe(0)
    expect(findPumpExit(s => s.length < 5, { x: '', y: 'aa', z: '' })).toBe(3)
  })

  it('gives null when nothing up to the limit gets out', () => {
    expect(findPumpExit(s => s.length < 5, { x: '', y: 'aa', z: '' }, 2)).toBeNull()
  })
})

describe('roundMessage', () => {
  const lost = chooseWorstSplit(ww, 4, 'aaaaaaaa')

  it('says what a win is worth', () => {
    const message = 'You win this round. A proof needs the same thing for every p and every split.'
    expect(roundMessage(ww, chooseWorstSplit(ww, 4, 'aaaabaaaab'), 0)).toBe(message)
    expect(roundMessage(anbn, chooseWorstSplit(anbn, 2, 'aabb'), 2)).toBe(message)
  })

  it('says when another i would do it', () => {
    expect(roundMessage(anbn, { x: '', y: 'a', z: 'abb' }, 1)).toBe('This one is still in aⁿbⁿ. Another i gets out.')
  })

  it('says why the witness failed', () => {
    expect(roundMessage(ww, lost, 2)).toBe(
      'No i gets out of this split. With y = aa repeated 0 to 20 times, the string stays in ww. Try another witness.'
    )
  })
})

describe('validateWitness', () => {
  it('takes a word of the language that is at least p long', () => {
    expect(validateWitness(anbn, 2, 'aabb')).toEqual({ ok: true })
  })

  it.each([
    ['a word outside the language', 2, 'aba', 'This word is not in the language.'],
    ['a word shorter than p', 10, 'aabb', 'The witness is shorter than the pumping length p.'],
    ['a p over the limit', PUMPING_BOUNDS.MAX_P + 1, 'aabb', 'p must be at most 50.'],
    ['a word over the limit', 2, 'a'.repeat(PUMPING_BOUNDS.MAX_WITNESS_LEN + 1), 'The witness must be at most 200 characters.'],
  ])('refuses %s', (_name, p, w, message) => {
    expect(validateWitness(anbn, p, w)).toEqual({ ok: false, message })
  })
})

describe('validateSplit', () => {
  it('takes a split with xy inside the first p letters and something in y', () => {
    expect(validateSplit(4, { x: 'aa', y: 'a', z: 'abbbb' })).toEqual({ ok: true })
  })

  it.each([
    ['xy longer than p', { x: 'aaaa', y: 'b', z: 'bbb' }, 'xy is longer than p.'],
    ['an empty y', { x: '', y: '', z: 'aaaabbbb' }, 'y must be non-empty.'],
  ])('refuses %s', (_name, split, message) => {
    expect(validateSplit(4, split)).toEqual({ ok: false, message })
  })
})

describe('playDemoRound', () => {
  it.each(NONREGULAR_LANGUAGES.map(lang => [lang.label, lang] as const))('ends outside %s', (_label, lang) => {
    for (const p of [1, 2, 5, 12, PUMPING_BOUNDS.MAX_P]) {
      const round = playDemoRound(lang, p)
      expect(round).toMatchObject({ languageId: lang.id, p, w: lang.witness(p), stage: 'verdict' })
      expect(round.result!.inLanguage).toBe(false)
      expect(lang.member(round.result!.pumped)).toBe(false)
    }
  })
})
