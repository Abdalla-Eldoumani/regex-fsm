export type TokenType =
  | 'SYMBOL'
  | 'UNION'
  | 'STAR'
  | 'PLUS'
  | 'OPTIONAL'
  | 'LPAREN'
  | 'RPAREN'
  | 'EPSILON'
  | 'EMPTYSET'
  | 'EOF'

export interface Token {
  type: TokenType
  value?: string
  pos: number
}

// 'empty' is λ, the language that holds only the empty string.
// 'emptyset' is ∅, the language that holds nothing.
export type RegexNode =
  | { type: 'empty' }
  | { type: 'emptyset' }
  | { type: 'symbol'; value: string }
  | { type: 'concat'; left: RegexNode; right: RegexNode }
  | { type: 'union'; left: RegexNode; right: RegexNode }
  | { type: 'star'; child: RegexNode }
  | { type: 'plus'; child: RegexNode }
  | { type: 'optional'; child: RegexNode }

/** The nodes right under this one, left before right. */
export function childrenOf(node: RegexNode): RegexNode[] {
  if ('left' in node) return [node.left, node.right]
  if ('child' in node) return [node.child]
  return []
}
