import { isLetter } from '@/ui/letters'

// A line can carry a whole regex. Its letters are small signs and the rest is ink text
// between them, and every character gets a cell of a known width, because the layout
// has to know how long a label is before anything is drawn.
const NARROW: Record<string, number> = { '(': 8, ')': 8, '*': 9, '|': 9, '+': 15 }

export const LETTER = 9
export const PLATE = 26

// The dots mark where a label was cut.
const isSign = (char: string) => char !== '…' && isLetter(char)
const cell = (char: string) => (isSign(char) ? 2 * LETTER + 1 : NARROW[char] ?? 13)

export const regexWidth = (text: string): number => [...text].reduce((sum, char) => sum + cell(char), 12)

interface Cell {
  char: string
  x: number
  letter: boolean
}

// Where each character goes, with the middle of the sign at 0.
export function regexCells(text: string): Cell[] {
  const cells: Cell[] = []
  let x = 6 - regexWidth(text) / 2
  for (const char of text) {
    cells.push({ char, x: x + cell(char) / 2, letter: isSign(char) })
    x += cell(char)
  }
  return cells
}

// As much of a regex as fits, for a line that has no room for all of it.
export function shorten(text: string, width: number): string {
  if (regexWidth(text) <= width) return text
  let short = ''
  for (const char of text) {
    if (regexWidth(`${short}${char}…`) > width) break
    short += char
  }
  return `${short}…`
}
