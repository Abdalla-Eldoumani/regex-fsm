// One colour per letter, in alphabetical order, so a letter keeps its colour on
// every page. The letter is always written on the line as well.
const COLOURS = [
  '#0B5CAD', // blue
  '#D62F27', // red
  '#0B7A4B', // green
  '#B86E00', // ochre
  '#7B3FA0', // purple
  '#007C93', // teal
  '#8A4B2A', // brown
  '#C43A7E', // pink
  '#5B6570', // grey
]

export const INK = '#13233A'
export const WALK = '#5B6676'
export const DEAD = '#8A94A3'

export type LineColours = ReadonlyMap<string, string>

export function lineColours(alphabet: Iterable<string>): LineColours {
  const letters = [...new Set(alphabet)].sort()
  return new Map(letters.map((letter, i) => [letter, COLOURS[i % COLOURS.length]]))
}
