import { describe, it, expect } from 'vitest'
import { parseEdgeLabel } from '@/editor/edgeLabel'

describe('parseEdgeLabel', () => {
  it.each([
    ['a', ['a']],
    ['a,b', ['a', 'b']],
    ['a, b', ['a', 'b']],
    ['a b', ['a', 'b']],
    [' a ,, b , ', ['a', 'b']],
    ['a, b, a', ['a', 'b']],
    ['0,1', ['0', '1']],
    ['λ', [null]],
    ['ε', [null]],
    ['a, λ, ε', ['a', null]],
    ['', [null]],
    ['  ', [null]],
  ])('reads %j', (text, symbols) => {
    expect(parseEdgeLabel(text)).toEqual({ ok: true, symbols })
  })

  it.each([
    ['ab', 'ab'],
    ['a, bc', 'bc'],
    ['a+b', 'a+b'],
  ])('refuses %j and names the part that is too long', (text, part) => {
    expect(parseEdgeLabel(text)).toEqual({
      ok: false,
      error: `"${part}" is more than one letter. Put commas between letters, like a, b.`,
    })
  })
})
