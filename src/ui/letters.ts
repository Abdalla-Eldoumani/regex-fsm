const NOT_LETTERS = new Set([...'()+|*?\\, λεϵ∅'])

// Anything in a regex that stands for itself. An emoji doesn't, because the parser reads
// it as two characters.
export function isLetter(char: string): boolean {
  return char.length === 1 && char.trim() !== '' && !NOT_LETTERS.has(char)
}
