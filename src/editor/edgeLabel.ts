export type EdgeLabel = { ok: true; symbols: Array<string | null> } | { ok: false; error: string }

/** The moves an arrow's label stands for: "a, b" is two of them. A λ-move is null, and so
 *  is an empty label. */
export function parseEdgeLabel(text: string): EdgeLabel {
  const names = text.split(/[\s,]+/).filter(Boolean)
  const tooLong = names.find(name => [...name].length > 1)
  if (tooLong) {
    return { ok: false, error: `"${tooLong}" is more than one letter. Put commas between letters, like a, b.` }
  }
  const symbols = names.map(name => (name === 'λ' || name === 'ε' ? null : name))
  return { ok: true, symbols: symbols.length > 0 ? [...new Set(symbols)] : [null] }
}
