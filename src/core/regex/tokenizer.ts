import { Token } from './ast'
import { RegexSyntaxError } from './error'

export function tokenize(input: string): Token[] {
  const tokens: Token[] = []
  let pos = 0

  while (pos < input.length) {
    const char = input[pos]

    if (/\s/.test(char)) {
      pos++
      continue
    }

    if (char === '\\') {
      if (pos + 1 === input.length) {
        throw new RegexSyntaxError("There's nothing after this \\.", pos)
      }
      tokens.push({ type: 'SYMBOL', value: input[pos + 1], pos })
      pos += 2
      continue
    }

    if (char === 'ε' || char === 'λ') {
      tokens.push({ type: 'EPSILON', pos })
      pos++
      continue
    }

    if (char === '∅') {
      tokens.push({ type: 'EMPTYSET', pos })
      pos++
      continue
    }

    if (char === '(') {
      tokens.push({ type: 'LPAREN', pos })
      pos++
      continue
    }

    if (char === ')') {
      tokens.push({ type: 'RPAREN', pos })
      pos++
      continue
    }

    if (char === '*') {
      tokens.push({ type: 'STAR', pos })
      pos++
      continue
    }

    if (char === '?') {
      tokens.push({ type: 'OPTIONAL', pos })
      pos++
      continue
    }

    if (char === '|') {
      tokens.push({ type: 'UNION', pos })
      pos++
      continue
    }

    if (char === '+') {
      // Union (a + b) and closure (a+) share this sign. The parser tells them
      // apart by what comes next.
      tokens.push({ type: 'PLUS', pos })
      pos++
      continue
    }

    if (/[a-zA-Z0-9]/.test(char)) {
      tokens.push({ type: 'SYMBOL', value: char, pos })
      pos++
      continue
    }

    const shown = String.fromCodePoint(input.codePointAt(pos)!)
    throw new RegexSyntaxError(`${shown} isn't a letter or a digit. Type \\${shown} to use it as one.`, pos)
  }

  tokens.push({ type: 'EOF', pos })
  return tokens
}
