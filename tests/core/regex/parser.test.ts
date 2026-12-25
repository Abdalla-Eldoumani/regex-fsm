import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { parse, parseWithSpans } from '@/core/regex/parser'
import { RegexSyntaxError } from '@/core/regex/error'
import { formatRegex } from '@/notation/format'
import { buildNFA } from '@/core/algorithms/thompson'
import { nfaToDFA } from '@/core/algorithms/subset'
import { RegexNode } from '@/core/regex/ast'
import { TooLargeError, BOUNDS } from '@/core/automata/types'
import { regexArb } from '../../utils'

describe('parser', () => {
  describe('single symbols', () => {
    it('parses single letter', () => {
      const ast = parse('a')
      expect(ast).toEqual({ type: 'symbol', value: 'a' })
    })

    it('parses single digit', () => {
      const ast = parse('0')
      expect(ast).toEqual({ type: 'symbol', value: '0' })
    })

    it('parses uppercase letter', () => {
      const ast = parse('Z')
      expect(ast).toEqual({ type: 'symbol', value: 'Z' })
    })
  })

  describe('epsilon', () => {
    it('parses epsilon (ε)', () => {
      const ast = parse('ε')
      expect(ast).toEqual({ type: 'empty' })
    })

    it('parses lambda (λ)', () => {
      const ast = parse('λ')
      expect(ast).toEqual({ type: 'empty' })
    })
  })

  describe('empty language', () => {
    it('parses ∅ on its own and as an operand', () => {
      expect(parse('∅')).toEqual({ type: 'emptyset' })
      expect(parse('a+∅')).toEqual({
        type: 'union',
        left: { type: 'symbol', value: 'a' },
        right: { type: 'emptyset' },
      })
      expect(parse('∅*')).toEqual({ type: 'star', child: { type: 'emptyset' } })
    })
  })

  describe('concatenation', () => {
    it('parses two symbols', () => {
      const ast = parse('ab')
      expect(ast).toEqual({
        type: 'concat',
        left: { type: 'symbol', value: 'a' },
        right: { type: 'symbol', value: 'b' },
      })
    })

    it('parses three symbols', () => {
      const ast = parse('abc')
      expect(ast).toEqual({
        type: 'concat',
        left: {
          type: 'concat',
          left: { type: 'symbol', value: 'a' },
          right: { type: 'symbol', value: 'b' },
        },
        right: { type: 'symbol', value: 'c' },
      })
    })

    it('parses many symbols', () => {
      const ast = parse('abcde')
      expect(ast.type).toBe('concat')
    })
  })

  describe('union', () => {
    it('parses union with pipe', () => {
      const ast = parse('a|b')
      expect(ast).toEqual({
        type: 'union',
        left: { type: 'symbol', value: 'a' },
        right: { type: 'symbol', value: 'b' },
      })
    })

    it('parses multiple unions', () => {
      const ast = parse('a|b|c')
      expect(ast).toEqual({
        type: 'union',
        left: {
          type: 'union',
          left: { type: 'symbol', value: 'a' },
          right: { type: 'symbol', value: 'b' },
        },
        right: { type: 'symbol', value: 'c' },
      })
    })
  })

  describe('course union with +', () => {
    // Course PDF Definition 3.9: union is written `+` between operands.
    // A `+` with an operand after it is union; a `+` with nothing parseable
    // after it is positive closure. These ASTs are derived by hand from the
    // grammar (union loosest < concat < closure), not pasted from parser output.
    it('parses a+b as union of a and b', () => {
      const ast = parse('a+b')
      expect(ast).toEqual({
        type: 'union',
        left: { type: 'symbol', value: 'a' },
        right: { type: 'symbol', value: 'b' },
      })
    })

    it('parses a + b (with spaces) as union of a and b', () => {
      const ast = parse('a + b')
      expect(ast).toEqual({
        type: 'union',
        left: { type: 'symbol', value: 'a' },
        right: { type: 'symbol', value: 'b' },
      })
    })

    it('parses (a+b) as union of a and b', () => {
      const ast = parse('(a+b)')
      expect(ast).toEqual({
        type: 'union',
        left: { type: 'symbol', value: 'a' },
        right: { type: 'symbol', value: 'b' },
      })
    })

    it('parses + and | as the identical union AST', () => {
      expect(parse('a+b')).toEqual(parse('a|b'))
    })

    it('parses multiple +-unions left-associatively', () => {
      const ast = parse('a+b+c')
      expect(ast).toEqual({
        type: 'union',
        left: {
          type: 'union',
          left: { type: 'symbol', value: 'a' },
          right: { type: 'symbol', value: 'b' },
        },
        right: { type: 'symbol', value: 'c' },
      })
    })

    it('parses a*b+c?d|e with union loosest', () => {
      // Hand derivation against the grammar:
      //   top-level | splits into [a*b+c?d] and [e]
      //   within a*b+c?d the + has operand c after it, so it is union:
      //     a* b  +  c? d  =  union( concat(star a, b), concat(optional c, d) )
      //   full = union( union(concat(star a, b), concat(optional c, d)), e )
      const ast = parse('a*b+c?d|e')
      expect(ast).toEqual({
        type: 'union',
        left: {
          type: 'union',
          left: {
            type: 'concat',
            left: { type: 'star', child: { type: 'symbol', value: 'a' } },
            right: { type: 'symbol', value: 'b' },
          },
          right: {
            type: 'concat',
            left: { type: 'optional', child: { type: 'symbol', value: 'c' } },
            right: { type: 'symbol', value: 'd' },
          },
        },
        right: { type: 'symbol', value: 'e' },
      })
    })

    it('builds the same NFA for (a+b)*abb and (a|b)*abb', () => {
      // The course's canonical example. After the fix both spellings produce the
      // identical union AST, so Thompson construction yields structurally identical
      // NFAs (state ids are generated deterministically from the AST).
      const plusNFA = buildNFA(parse('(a+b)*abb'))
      const pipeNFA = buildNFA(parse('(a|b)*abb'))
      expect(plusNFA).toEqual(pipeNFA)
    })

    it('builds the same DFA for (a+b)*abb and (a|b)*abb', () => {
      const plusDFA = nfaToDFA(buildNFA(parse('(a+b)*abb')))
      const pipeDFA = nfaToDFA(buildNFA(parse('(a|b)*abb')))
      expect(plusDFA).toEqual(pipeDFA)
    })
  })

  describe('kleene star', () => {
    it('parses star after symbol', () => {
      const ast = parse('a*')
      expect(ast).toEqual({
        type: 'star',
        child: { type: 'symbol', value: 'a' },
      })
    })

    it('parses star after concatenation', () => {
      const ast = parse('ab*')
      expect(ast).toEqual({
        type: 'concat',
        left: { type: 'symbol', value: 'a' },
        right: {
          type: 'star',
          child: { type: 'symbol', value: 'b' },
        },
      })
    })
  })

  describe('positive closure', () => {
    it('parses plus after symbol', () => {
      const ast = parse('a+')
      expect(ast).toEqual({
        type: 'plus',
        child: { type: 'symbol', value: 'a' },
      })
    })

    it('parses plus after concatenation', () => {
      const ast = parse('ab+')
      expect(ast).toEqual({
        type: 'concat',
        left: { type: 'symbol', value: 'a' },
        right: {
          type: 'plus',
          child: { type: 'symbol', value: 'b' },
        },
      })
    })
  })

  describe('optional', () => {
    it('parses question mark after symbol', () => {
      const ast = parse('a?')
      expect(ast).toEqual({
        type: 'optional',
        child: { type: 'symbol', value: 'a' },
      })
    })

    it('parses optional after concatenation', () => {
      const ast = parse('ab?')
      expect(ast).toEqual({
        type: 'concat',
        left: { type: 'symbol', value: 'a' },
        right: {
          type: 'optional',
          child: { type: 'symbol', value: 'b' },
        },
      })
    })
  })

  describe('grouping', () => {
    it('parses grouped symbol', () => {
      const ast = parse('(a)')
      expect(ast).toEqual({ type: 'symbol', value: 'a' })
    })

    it('parses grouped union', () => {
      const ast = parse('(a|b)')
      expect(ast).toEqual({
        type: 'union',
        left: { type: 'symbol', value: 'a' },
        right: { type: 'symbol', value: 'b' },
      })
    })

    it('parses star after grouped union', () => {
      const ast = parse('(a|b)*')
      expect(ast).toEqual({
        type: 'star',
        child: {
          type: 'union',
          left: { type: 'symbol', value: 'a' },
          right: { type: 'symbol', value: 'b' },
        },
      })
    })

    it('parses nested parentheses', () => {
      const ast = parse('((a))')
      expect(ast).toEqual({ type: 'symbol', value: 'a' })
    })

    it('parses multiple grouped expressions', () => {
      const ast = parse('(a)(b)')
      expect(ast).toEqual({
        type: 'concat',
        left: { type: 'symbol', value: 'a' },
        right: { type: 'symbol', value: 'b' },
      })
    })
  })

  describe('operator precedence', () => {
    it('star binds tighter than concatenation', () => {
      const ast = parse('ab*')
      expect(ast).toEqual({
        type: 'concat',
        left: { type: 'symbol', value: 'a' },
        right: {
          type: 'star',
          child: { type: 'symbol', value: 'b' },
        },
      })
    })

    it('concatenation binds tighter than union', () => {
      const ast = parse('ab|cd')
      expect(ast).toEqual({
        type: 'union',
        left: {
          type: 'concat',
          left: { type: 'symbol', value: 'a' },
          right: { type: 'symbol', value: 'b' },
        },
        right: {
          type: 'concat',
          left: { type: 'symbol', value: 'c' },
          right: { type: 'symbol', value: 'd' },
        },
      })
    })

    it('parentheses override precedence', () => {
      const ast = parse('(a|b)c')
      expect(ast).toEqual({
        type: 'concat',
        left: {
          type: 'union',
          left: { type: 'symbol', value: 'a' },
          right: { type: 'symbol', value: 'b' },
        },
        right: { type: 'symbol', value: 'c' },
      })
    })

    it('handles all operators with correct precedence', () => {
      const ast = parse('a|b*c')
      expect(ast).toEqual({
        type: 'union',
        left: { type: 'symbol', value: 'a' },
        right: {
          type: 'concat',
          left: {
            type: 'star',
            child: { type: 'symbol', value: 'b' },
          },
          right: { type: 'symbol', value: 'c' },
        },
      })
    })
  })

  describe('complex expressions', () => {
    it('parses (a|b)*abb', () => {
      const ast = parse('(a|b)*abb')
      expect(ast.type).toBe('concat')
      let curr = ast as Extract<RegexNode, { type: 'concat' }>
      expect(curr.left.type).toBe('concat')
      curr = curr.left as Extract<RegexNode, { type: 'concat' }>
      expect(curr.left.type).toBe('concat')
      curr = curr.left as Extract<RegexNode, { type: 'concat' }>
      expect(curr.left.type).toBe('star')
      const star = curr.left as Extract<RegexNode, { type: 'star' }>
      expect(star.child.type).toBe('union')
    })

    it('parses (a+b)*c', () => {
      // Course reading: (a+b) is union, so this is concat(star(union(a,b)), c).
      const ast = parse('(a+b)*c')
      expect(ast).toEqual({
        type: 'concat',
        left: {
          type: 'star',
          child: {
            type: 'union',
            left: { type: 'symbol', value: 'a' },
            right: { type: 'symbol', value: 'b' },
          },
        },
        right: { type: 'symbol', value: 'c' },
      })
    })

    it('parses a*b+c? with the + as union', () => {
      // Course reading: the + has operand c after it, so it is union (loosest):
      //   a* b  +  c?  =  union( concat(star a, b), optional c )
      const ast = parse('a*b+c?')
      expect(ast).toEqual({
        type: 'union',
        left: {
          type: 'concat',
          left: { type: 'star', child: { type: 'symbol', value: 'a' } },
          right: { type: 'symbol', value: 'b' },
        },
        right: { type: 'optional', child: { type: 'symbol', value: 'c' } },
      })
    })

    it('parses nested groups (a(b|c)*d)', () => {
      const ast = parse('a(b|c)*d')
      expect(ast.type).toBe('concat')
    })

    it('parses complex union (a|b)(c|d)', () => {
      const ast = parse('(a|b)(c|d)')
      expect(ast).toEqual({
        type: 'concat',
        left: {
          type: 'union',
          left: { type: 'symbol', value: 'a' },
          right: { type: 'symbol', value: 'b' },
        },
        right: {
          type: 'union',
          left: { type: 'symbol', value: 'c' },
          right: { type: 'symbol', value: 'd' },
        },
      })
    })

    it('parses deeply nested expression', () => {
      const ast = parse('((a|b)*c)+')
      expect(ast.type).toBe('plus')
      const plus = ast as Extract<RegexNode, { type: 'plus' }>
      expect(plus.child.type).toBe('concat')
    })

    it('parses all operators together', () => {
      const ast = parse('a*b+c?|d')
      expect(ast.type).toBe('union')
    })
  })

  describe('escaped characters', () => {
    it('parses escaped star', () => {
      const ast = parse('\\*')
      expect(ast).toEqual({ type: 'symbol', value: '*' })
    })

    it('parses escaped plus', () => {
      const ast = parse('\\+')
      expect(ast).toEqual({ type: 'symbol', value: '+' })
    })

    it('parses escaped pipe', () => {
      const ast = parse('\\|')
      expect(ast).toEqual({ type: 'symbol', value: '|' })
    })

    it('parses escaped parentheses', () => {
      const ast = parse('\\(\\)')
      expect(ast).toEqual({
        type: 'concat',
        left: { type: 'symbol', value: '(' },
        right: { type: 'symbol', value: ')' },
      })
    })

    it('parses escaped characters in complex expression', () => {
      const ast = parse('a\\*b')
      expect(ast).toEqual({
        type: 'concat',
        left: {
          type: 'concat',
          left: { type: 'symbol', value: 'a' },
          right: { type: 'symbol', value: '*' },
        },
        right: { type: 'symbol', value: 'b' },
      })
    })
  })

  describe('closure of a closure', () => {
    it('takes one closure after another when there are brackets between them', () => {
      expect(parse('(a*)*')).toEqual({
        type: 'star',
        child: { type: 'star', child: { type: 'symbol', value: 'a' } },
      })
      expect(parse('((a+b)*)*b')).toEqual({
        type: 'concat',
        left: { type: 'star', child: parse('(a+b)*') },
        right: { type: 'symbol', value: 'b' },
      })
      expect(parse('((a+)?)+').type).toBe('plus')
    })
  })

  describe('errors', () => {
    it.each([
      ['', 0, 'Enter a regular expression.'],
      ['   ', 0, 'Enter a regular expression.'],
      ['(a', 0, 'A closing bracket is missing.'],
      ['b((a)', 1, 'A closing bracket is missing.'],
      ['a(', 1, 'A closing bracket is missing.'],
      [')', 0, 'This closing bracket has no opening bracket.'],
      ['(a))', 3, 'This closing bracket has no opening bracket.'],
      ['a()', 1, "There's nothing between these brackets."],
      ['*a', 0, "There's nothing before this *."],
      ['a | *b', 4, "There's nothing before this *."],
      ['+b', 0, "There's nothing before this +."],
      ['a || b', 3, "There's nothing before this |."],
      ['a|', 1, "There's nothing after this |."],
      ['(a|)b', 2, "There's nothing after this |."],
      ['a**', 2, "* can't come right after *. Use brackets, like (a*)*."],
      ['b(ab)*+', 6, "+ can't come right after *. Use brackets, like (a*)+."],
      ['a+?b', 2, "? can't come right after +. Use brackets, like (a+)?."],
      ['a\\', 1, "There's nothing after this \\."],
      ['ab@', 2, "@ isn't a letter or a digit. Type \\@ to use it as one."],
    ])('%j fails at %i', (text, position, message) => {
      let error: unknown
      try {
        parse(text)
      } catch (e) {
        error = e
      }
      expect(error).toBeInstanceOf(RegexSyntaxError)
      expect(error).toMatchObject({ position, message })
    })
  })

  describe('spans', () => {
    // Root first, then left before right.
    function pieces(text: string): string[] {
      const { ast, spans } = parseWithSpans(text)
      const out: string[] = []
      const walk = (node: RegexNode) => {
        out.push(text.slice(...spans.get(node)!))
        if ('left' in node) [node.left, node.right].forEach(walk)
        if ('child' in node) walk(node.child)
      }
      walk(ast)
      return out
    }

    it('takes in the brackets around a node and the star after it', () => {
      expect(pieces('(a + b)*ab')).toEqual(['(a + b)*ab', '(a + b)*a', '(a + b)*', '(a + b)', 'a', 'b', 'a', 'b'])
      expect(pieces('((a)) | \\*')).toEqual(['((a)) | \\*', '((a))', '\\*'])
    })

    it('leaves out the space around the expression', () => {
      expect(pieces('  a b  ')).toEqual(['a b', 'a', 'b'])
    })

    it('gives every node text that parses back to that node', () => {
      fc.assert(
        fc.property(regexArb(), fc.constantFrom('course' as const, 'textbook' as const), (tree, mode) => {
          const text = formatRegex(tree, mode)
          const { ast, spans } = parseWithSpans(text)
          expect(spans.get(ast)).toEqual([0, text.length])
          for (const [node, span] of spans) expect(parse(text.slice(...span))).toEqual(node)
        }),
        { seed: 39, numRuns: 200 }
      )
    })
  })

  describe('edge cases', () => {
    it('handles single parentheses pair', () => {
      const ast = parse('(a)')
      expect(ast).toEqual({ type: 'symbol', value: 'a' })
    })

    it('handles many nested parentheses', () => {
      const ast = parse('((((a))))')
      expect(ast).toEqual({ type: 'symbol', value: 'a' })
    })

    it('handles long concatenation', () => {
      const input = 'a'.repeat(100)
      const ast = parse(input)
      expect(ast.type).toBe('concat')
    })

    it('handles long union', () => {
      const ast = parse('a|b|c|d|e|f|g|h')
      expect(ast.type).toBe('union')
    })

    it('handles alternating operators', () => {
      // c+ is genuine positive closure here (nothing follows it), so the whole
      // expression is a concatenation of quantified atoms.
      const ast = parse('a*b?c+')
      expect(ast.type).toBe('concat')
    })

    it('handles epsilon with operators', () => {
      const ast = parse('ε*')
      expect(ast).toEqual({
        type: 'star',
        child: { type: 'empty' },
      })
    })

    it('handles epsilon in union', () => {
      const ast = parse('a|ε')
      expect(ast).toEqual({
        type: 'union',
        left: { type: 'symbol', value: 'a' },
        right: { type: 'empty' },
      })
    })

    it('handles mixed epsilon symbols', () => {
      const ast = parse('ε|λ')
      expect(ast).toEqual({
        type: 'union',
        left: { type: 'empty' },
        right: { type: 'empty' },
      })
    })

    it('handles operators after groups', () => {
      const ast = parse('(ab)*')
      expect(ast.type).toBe('star')
    })

    it('handles empty groups in union', () => {
      const ast = parse('(a|ε)')
      expect(ast).toEqual({
        type: 'union',
        left: { type: 'symbol', value: 'a' },
        right: { type: 'empty' },
      })
    })
  })

  describe('real-world patterns', () => {
    it('parses identifier pattern', () => {
      const ast = parse('(a|b|c)(a|b|c|0|1|2)*')
      expect(ast.type).toBe('concat')
    })

    it('parses binary number pattern', () => {
      const ast = parse('(0|1)(0|1)*')
      expect(ast.type).toBe('concat')
    })

    it('parses optional prefix pattern', () => {
      const ast = parse('(a|ε)b')
      expect(ast.type).toBe('concat')
    })

    it('parses alternating pattern', () => {
      const ast = parse('(ab)*')
      expect(ast.type).toBe('star')
    })

    it('parses complex language pattern', () => {
      const ast = parse('(a|b)*abb')
      expect(ast.type).toBe('concat')
    })
  })

  describe('nesting', () => {
    it('refuses brackets nested past the limit instead of running out of stack', () => {
      const nested = (depth: number) => '('.repeat(depth) + 'a' + ')'.repeat(depth)

      expect(parse(nested(BOUNDS.MAX_PARSE_DEPTH))).toEqual({ type: 'symbol', value: 'a' })
      expect(() => parse(nested(BOUNDS.MAX_PARSE_DEPTH + 1))).toThrow(TooLargeError)
      expect(() => parse(nested(BOUNDS.MAX_PARSE_DEPTH + 1))).toThrow(/too large/)
    })

    it('counts how deep the brackets go, not how many there are', () => {
      expect(() => parse('(a)'.repeat(BOUNDS.MAX_PARSE_DEPTH + 1))).not.toThrow()
    })
  })
})
