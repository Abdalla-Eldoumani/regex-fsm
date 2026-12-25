import type { Automaton } from '@/core/automata/types'
import { transitionTable } from './transitionTable'

// A spreadsheet runs a cell that starts with one of these as a formula. A ' in front makes
// it text, and it has to be there before the quotes go around.
function csvCell(raw: string): string {
  const s = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function automatonToCSV(automaton: Automaton): string {
  return transitionTable(automaton).map(row => row.map(csvCell).join(',')).join('\n')
}
