import type { Automaton } from '@/core/automata/types'
import { transitionTable } from './transitionTable'

// The backslash goes first. After it, \| in a name would come out as \\| and open a column.
function mdCell(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
}

export function automatonToMarkdown(automaton: Automaton): string {
  const [headings, ...states] = transitionTable(automaton)
  const row = (cells: string[]) => `| ${cells.map(mdCell).join(' | ')} |`
  return [row(headings), row(headings.map(() => '---')), ...states.map(row)].join('\n')
}
