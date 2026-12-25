const NOT_LETTERS = new Set([...'()+|*?, λεϵ∅'])

// Anything in a regex that stands for itself.
export function isLetter(char: string): boolean {
  return char.trim() !== '' && !NOT_LETTERS.has(char)
}
