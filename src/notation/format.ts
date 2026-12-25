import { RegexNode } from '@/core/regex/ast'
import { GLYPHS, NotationMode } from './glyphs'

// How tightly each kind of node holds together. A child that holds less tightly than
// its place asks for gets brackets.
const PREC = {
  union: 0,
  concat: 1,
  closure: 2,
  atom: 3,
} as const

type PrecLevel = typeof PREC[keyof typeof PREC]

function nodePrec(node: RegexNode): PrecLevel {
  switch (node.type) {
    case 'union': return PREC.union
    case 'concat': return PREC.concat
    case 'star':
    case 'plus':
    case 'optional': return PREC.closure
    case 'symbol':
    case 'empty':
    case 'emptyset': return PREC.atom
  }
}

function fmt(node: RegexNode, mode: NotationMode, minPrec: PrecLevel): string {
  const inner = fmtInner(node, mode)
  return nodePrec(node) < minPrec ? `(${inner})` : inner
}

function fmtInner(node: RegexNode, mode: NotationMode): string {
  const glyphs = GLYPHS[mode]

  switch (node.type) {
    case 'empty':
      return glyphs.empty

    case 'emptyset':
      return '∅'

    case 'symbol':
      return /[a-zA-Z0-9]/.test(node.value) ? node.value : `\\${node.value}`

    case 'union': {
      const sep = mode === 'course' ? ` ${glyphs.union} ` : glyphs.union
      // The parser groups a + b + c to the left, so a union on the right needs brackets.
      return `${fmt(node.left, mode, PREC.union)}${sep}${fmt(node.right, mode, PREC.concat)}`
    }

    case 'concat': {
      const { left, right } = node
      // A closure + with more text after it would read as union: a+b is not (a+)b.
      const endsInPlus = left.type === 'plus' || (left.type === 'concat' && left.right.type === 'plus')
      const leftStr = endsInPlus ? `(${fmtInner(left, mode)})` : fmt(left, mode, PREC.concat)
      return `${leftStr}${fmt(right, mode, PREC.closure)}`
    }

    // The closure signs are the same in both notations, so + here is not glyphs.union.
    // A closure inside a closure needs brackets too: (a*)*.
    case 'star':
      return `${fmt(node.child, mode, PREC.atom)}*`

    case 'plus':
      return `${fmt(node.child, mode, PREC.atom)}+`

    case 'optional':
      return `${fmt(node.child, mode, PREC.atom)}?`
  }
}

/** Parsing the result gives the same tree back, in both notations. */
export function formatRegex(ast: RegexNode, mode: NotationMode): string {
  return fmt(ast, mode, PREC.union)
}
