import { Token, RegexNode } from './ast'
import { RegexSyntaxError } from './error'
import { tokenize } from './tokenizer'
import { TooLargeError, BOUNDS } from '../automata/types'

/** Start and end offsets into the typed text, end not included. */
export type Span = [number, number]

class Parser {
  readonly spans = new Map<RegexNode, Span>()
  private pos = 0
  // Brackets open right now. They are the only thing that makes the parser recurse.
  private depth = 0

  constructor(
    private readonly text: string,
    private readonly tokens: Token[]
  ) {}

  private current(): Token {
    return this.tokens[this.pos]
  }

  private advance(): Token {
    return this.tokens[this.pos++]
  }

  private match(...types: Token['type'][]): boolean {
    return types.includes(this.current().type)
  }

  // `+` is union when something that can start an operand follows it, and closure
  // otherwise. `|` is always union.
  private plusIsUnion(): boolean {
    return (
      this.match('PLUS') &&
      ['SYMBOL', 'EPSILON', 'EMPTYSET', 'LPAREN'].includes(this.tokens[this.pos + 1].type)
    )
  }

  private unionHere(): boolean {
    return this.match('UNION') || this.plusIsUnion()
  }

  private sign(token: Token): string {
    return this.text[token.pos]
  }

  private endOf(token: Token): number {
    return token.pos + (this.sign(token) === '\\' ? 2 : 1)
  }

  private spanned(node: RegexNode, start: number, end: number): RegexNode {
    this.spans.set(node, [start, end])
    return node
  }

  private join(type: 'concat' | 'union', left: RegexNode, right: RegexNode): RegexNode {
    return this.spanned({ type, left, right }, this.spans.get(left)![0], this.spans.get(right)![1])
  }

  // Called where an operand has to start and doesn't.
  private missingOperand(): RegexSyntaxError {
    const token = this.current()
    const before = this.tokens[this.pos - 1]
    if (token.type !== 'EOF' && token.type !== 'RPAREN') {
      return new RegexSyntaxError(`There's nothing before this ${this.sign(token)}.`, token.pos)
    }
    if (!before) {
      return new RegexSyntaxError('This closing bracket has no opening bracket.', token.pos)
    }
    if (before.type !== 'LPAREN') {
      return new RegexSyntaxError(`There's nothing after this ${this.sign(before)}.`, before.pos)
    }
    return new RegexSyntaxError(
      token.type === 'EOF' ? 'A closing bracket is missing.' : "There's nothing between these brackets.",
      before.pos
    )
  }

  parse(): RegexNode {
    if (this.match('EOF')) {
      throw new RegexSyntaxError('Enter a regular expression.', 0)
    }
    const node = this.parseUnion()
    if (!this.match('EOF')) {
      throw new RegexSyntaxError('This closing bracket has no opening bracket.', this.current().pos)
    }
    return node
  }

  private parseUnion(): RegexNode {
    let left = this.parseConcat()

    while (this.unionHere()) {
      this.advance()
      left = this.join('union', left, this.parseConcat())
    }

    return left
  }

  private parseConcat(): RegexNode {
    const nodes: RegexNode[] = []

    while (!this.match('EOF', 'RPAREN') && !this.unionHere()) {
      nodes.push(this.parseRepeat())
    }

    if (nodes.length === 0) throw this.missingOperand()
    return nodes.reduce((left, right) => this.join('concat', left, right))
  }

  private parseRepeat(): RegexNode {
    let node = this.parseAtom()
    let last: Token | null = null

    while (this.match('STAR', 'OPTIONAL') || (this.match('PLUS') && !this.plusIsUnion())) {
      const token = this.advance()
      const sign = this.sign(token)
      // Only a closure straight after another one is refused, so (a*)* is fine.
      if (last) {
        const before = this.sign(last)
        throw new RegexSyntaxError(
          `${sign} can't come right after ${before}. Use brackets, like (a${before})${sign}.`,
          token.pos
        )
      }
      last = token

      const type = token.type === 'STAR' ? 'star' : token.type === 'PLUS' ? 'plus' : 'optional'
      node = this.spanned({ type, child: node }, this.spans.get(node)![0], this.endOf(token))
    }

    return node
  }

  private parseAtom(): RegexNode {
    if (!this.match('SYMBOL', 'EPSILON', 'EMPTYSET', 'LPAREN')) throw this.missingOperand()

    const token = this.advance()
    if (token.type === 'LPAREN') return this.parseGroup(token)

    const node: RegexNode =
      token.type === 'SYMBOL'
        ? { type: 'symbol', value: token.value! }
        : { type: token.type === 'EPSILON' ? 'empty' : 'emptyset' }
    return this.spanned(node, token.pos, this.endOf(token))
  }

  private parseGroup(open: Token): RegexNode {
    if (++this.depth > BOUNDS.MAX_PARSE_DEPTH) {
      throw new TooLargeError('parser-depth', BOUNDS.MAX_PARSE_DEPTH)
    }
    const node = this.parseUnion()
    if (!this.match('RPAREN')) {
      throw new RegexSyntaxError('A closing bracket is missing.', open.pos)
    }
    this.depth--
    return this.spanned(node, open.pos, this.endOf(this.advance()))
  }
}

/** A node's span takes in the brackets around it and the star after it. */
export function parseWithSpans(text: string): { ast: RegexNode; spans: Map<RegexNode, Span> } {
  const parser = new Parser(text, tokenize(text))
  return { ast: parser.parse(), spans: parser.spans }
}

export function parse(text: string): RegexNode {
  return parseWithSpans(text).ast
}
