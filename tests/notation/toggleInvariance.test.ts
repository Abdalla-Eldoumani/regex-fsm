import { expect, it } from 'vitest'
import { formatRegex } from '@/notation/format'
import { parse } from '@/core/regex/parser'

it.each(['(a + b)*abb', 'a + b', 'a+', 'ab + c', 'a + λ'])('%s is the same expression in both notations', text => {
  const ast = parse(text)
  expect(parse(formatRegex(ast, 'course'))).toEqual(ast)
  expect(parse(formatRegex(ast, 'textbook'))).toEqual(ast)
})
