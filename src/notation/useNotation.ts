import { useContext } from 'react'
import type { RegexNode } from '@/core/regex/ast'
import { formatRegex } from './format'
import { GLYPHS, type NotationMode } from './glyphs'
import { NotationContext } from './NotationContext'

export interface UseNotationReturn {
  mode: NotationMode
  setMode: (mode: NotationMode) => void
  glyphs: (typeof GLYPHS)[NotationMode]
  format: (ast: RegexNode) => string
}

export function useNotation(): UseNotationReturn {
  const context = useContext(NotationContext)
  if (context === undefined) throw new Error('useNotation needs a NotationProvider around it.')
  const { mode, setMode } = context
  return { mode, setMode, glyphs: GLYPHS[mode], format: ast => formatRegex(ast, mode) }
}
