import { RegexNode } from './ast'

/** A shorter expression for the same language. */
export function simplify(r: RegexNode): RegexNode {
  switch (r.type) {
    case 'empty':
    case 'emptyset':
    case 'symbol':
      return r

    case 'concat': {
      const left = simplify(r.left)
      const right = simplify(r.right)
      if (left.type === 'emptyset' || right.type === 'emptyset') return { type: 'emptyset' }
      if (left.type === 'empty') return right
      if (right.type === 'empty') return left
      return join(left, right)
    }

    case 'union': {
      const left = simplify(r.left)
      const right = simplify(r.right)
      if (left.type === 'emptyset') return right
      if (right.type === 'emptyset') return left
      // An expression has finitely many derivatives only when unions that differ in
      // order, grouping or repeats count as the same one. So: flat, no repeats, sorted.
      const terms = new Map<string, RegexNode>()
      const collect = (node: RegexNode) => {
        if (node.type === 'union') {
          collect(node.left)
          collect(node.right)
        } else {
          terms.set(canonical(node), node)
        }
      }
      collect(left)
      collect(right)
      return [...terms.keys()]
        .sort()
        .map(key => terms.get(key)!)
        .reduce((all, term) => ({ type: 'union', left: all, right: term }))
    }

    case 'star': {
      const child = simplify(r.child)
      if (child.type === 'emptyset' || child.type === 'empty') return { type: 'empty' }
      if (child.type === 'star') return child
      return { type: 'star', child }
    }

    case 'plus': {
      const child = simplify(r.child)
      if (child.type === 'emptyset' || child.type === 'empty') return child
      return { type: 'plus', child }
    }

    case 'optional': {
      const child = simplify(r.child)
      if (child.type === 'emptyset' || child.type === 'empty') return { type: 'empty' }
      return { type: 'optional', child }
    }
  }
}

// The parser groups abc as (ab)c. The same grouping here prints without brackets.
function join(left: RegexNode, right: RegexNode): RegexNode {
  if (right.type !== 'concat') return { type: 'concat', left, right }
  return { type: 'concat', left: join(left, right.left), right: right.right }
}

/** Two expressions get the same key only when they are the same tree. */
export function canonical(r: RegexNode): string {
  switch (r.type) {
    case 'empty': return 'λ'
    case 'emptyset': return '∅'
    case 'symbol': return /[a-zA-Z0-9]/.test(r.value) ? r.value : `\\${r.value}`
    case 'concat': return `(${canonical(r.left)}.${canonical(r.right)})`
    case 'union': return `(${canonical(r.left)}|${canonical(r.right)})`
    case 'star': return `(${canonical(r.child)})*`
    case 'plus': return `(${canonical(r.child)})+`
    case 'optional': return `(${canonical(r.child)})?`
  }
}
