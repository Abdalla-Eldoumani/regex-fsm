import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { formatRegex } from '@/notation/format'
import { GLYPHS, NotationMode } from '@/notation/glyphs'
import { parse } from '@/core/regex/parser'
import { RegexNode } from '@/core/regex/ast'
import { regexArb } from '../utils'

const MODES: NotationMode[] = ['course', 'textbook']

describe('formatRegex', () => {
  describe('glyph map sanity', () => {
    it('course union glyph is +', () => {
      expect(GLYPHS.course.union).toBe('+')
    })
    it('course empty glyph is λ', () => {
      expect(GLYPHS.course.empty).toBe('λ')
    })
    it('textbook union glyph is |', () => {
      expect(GLYPHS.textbook.union).toBe('|')
    })
    it('textbook empty glyph is ε', () => {
      expect(GLYPHS.textbook.empty).toBe('ε')
    })
    it('only union and empty-string differ between modes', () => {
      expect(GLYPHS.course.union).not.toBe(GLYPHS.textbook.union)
      expect(GLYPHS.course.empty).not.toBe(GLYPHS.textbook.empty)
    })
  })

  describe('unit cases', () => {
    it('formats a symbol in both modes', () => {
      const ast: RegexNode = { type: 'symbol', value: 'a' }
      expect(formatRegex(ast, 'course')).toBe('a')
      expect(formatRegex(ast, 'textbook')).toBe('a')
    })

    it('formats empty node as λ in course mode', () => {
      const ast: RegexNode = { type: 'empty' }
      expect(formatRegex(ast, 'course')).toBe('λ')
    })

    it('formats empty node as ε in textbook mode', () => {
      const ast: RegexNode = { type: 'empty' }
      expect(formatRegex(ast, 'textbook')).toBe('ε')
    })

    it('formats union with spaces in course mode', () => {
      const ast: RegexNode = {
        type: 'union',
        left: { type: 'symbol', value: 'a' },
        right: { type: 'symbol', value: 'b' },
      }
      // course mode uses ' + ' (spaced) so the + is unambiguous to the re-parser
      expect(formatRegex(ast, 'course')).toBe('a + b')
    })

    it('formats union without spaces in textbook mode', () => {
      const ast: RegexNode = {
        type: 'union',
        left: { type: 'symbol', value: 'a' },
        right: { type: 'symbol', value: 'b' },
      }
      expect(formatRegex(ast, 'textbook')).toBe('a|b')
    })

    it('formats star closure with * in both modes', () => {
      const ast: RegexNode = {
        type: 'star',
        child: { type: 'symbol', value: 'a' },
      }
      expect(formatRegex(ast, 'course')).toBe('a*')
      expect(formatRegex(ast, 'textbook')).toBe('a*')
    })

    it('formats positive closure with + from node type, not union glyph', () => {
      // In course mode '+' is also the union glyph, but a 'plus' node is always closure.
      const ast: RegexNode = {
        type: 'plus',
        child: { type: 'symbol', value: 'a' },
      }
      expect(formatRegex(ast, 'course')).toBe('a+')
      expect(formatRegex(ast, 'textbook')).toBe('a+')
    })

    it('formats optional with ?', () => {
      const ast: RegexNode = {
        type: 'optional',
        child: { type: 'symbol', value: 'a' },
      }
      expect(formatRegex(ast, 'course')).toBe('a?')
      expect(formatRegex(ast, 'textbook')).toBe('a?')
    })

    it('parenthesizes union inside star', () => {
      const ast: RegexNode = {
        type: 'star',
        child: {
          type: 'union',
          left: { type: 'symbol', value: 'a' },
          right: { type: 'symbol', value: 'b' },
        },
      }
      // The union child needs parens inside the star so it re-parses correctly.
      expect(formatRegex(ast, 'course')).toBe('(a + b)*')
      expect(formatRegex(ast, 'textbook')).toBe('(a|b)*')
    })

    it('parenthesizes concat inside star', () => {
      const ast: RegexNode = {
        type: 'star',
        child: {
          type: 'concat',
          left: { type: 'symbol', value: 'a' },
          right: { type: 'symbol', value: 'b' },
        },
      }
      expect(formatRegex(ast, 'course')).toBe('(ab)*')
      expect(formatRegex(ast, 'textbook')).toBe('(ab)*')
    })

    it('formats the canonical (a+b)*abb in course mode', () => {
      const ast = parse('(a + b)*abb')
      expect(formatRegex(ast, 'course')).toBe('(a + b)*abb')
    })

    it('formats the canonical (a+b)*abb in textbook mode', () => {
      const ast = parse('(a + b)*abb')
      expect(formatRegex(ast, 'textbook')).toBe('(a|b)*abb')
    })

    it('does not mutate the AST node', () => {
      const ast: RegexNode = {
        type: 'union',
        left: { type: 'symbol', value: 'a' },
        right: { type: 'symbol', value: 'b' },
      }
      const before = JSON.stringify(ast)
      formatRegex(ast, 'course')
      expect(JSON.stringify(ast)).toBe(before)
    })
  })

  describe('what the parser needs to read it back', () => {
    it('keeps a closure of a closure in brackets', () => {
      expect(formatRegex(parse('((a*)+)?'), 'course')).toBe('((a*)+)?')
    })

    it('writes ∅ the same way in both notations', () => {
      expect(formatRegex(parse('∅ + a'), 'course')).toBe('∅ + a')
      expect(formatRegex(parse('∅ + a'), 'textbook')).toBe('∅|a')
    })

    it('puts the backslash back on a symbol that needs one', () => {
      expect(formatRegex(parse('a\\*\\(\\\\'), 'course')).toBe('a\\*\\(\\\\')
    })

    it('puts brackets around a closure + only when text comes right after it', () => {
      expect(formatRegex(parse('(ba+)b'), 'course')).toBe('(ba+)b')
      expect(formatRegex(parse('b(a+)'), 'course')).toBe('ba+')
      expect(formatRegex(parse('b(a + b+)a'), 'course')).toBe('b(a + b+)a')
    })

    it.each(MODES)('gives the same tree back in %s notation', (mode) => {
      fc.assert(
        fc.property(regexArb(), (ast) => {
          expect(parse(formatRegex(ast, mode))).toEqual(ast)
        }),
        { seed: 42, numRuns: 300 }
      )
    })
  })
})
