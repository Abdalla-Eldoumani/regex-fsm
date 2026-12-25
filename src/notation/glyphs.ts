// The two signs the course and most textbooks write differently.

export type NotationMode = 'course' | 'textbook'

export const GLYPHS = {
  course: { union: '+', empty: 'λ' },
  textbook: { union: '|', empty: 'ε' },
} as const
