import type { Automaton } from '@/core/automata/types'
import { letterName } from '@/core/steps/minimizeSteps'
import { rowOrder } from '@/map/layout'
import { isLetter } from '@/ui/letters'

export interface Move {
  from: string
  symbol: string | null
  // A state, or the name somebody typed when no state has it.
  to: string
  stray?: true
}

// A machine that somebody is still making.
export interface Drawing {
  states: { id: string; name: string }[]
  start: string
  accept: string[]
  moves: Move[]
  letters: string[]
  lambda: boolean
}

export interface Editing {
  now: Drawing
  past: Drawing[]
  future: Drawing[]
  // On the map: nothing, the state a move leaves, or both of its ends.
  picked: string[]
  // The field somebody is in. It shows what they typed, and undo takes it back in one go.
  typing: { field: string; text: string; saved: boolean } | null
}

export type Change =
  | { type: 'load'; drawing: Drawing }
  | { type: 'add' }
  | { type: 'remove' | 'start' | 'accept'; id: string }
  // Puts a move on this letter between the two picked states, or takes it away.
  | { type: 'toggle'; symbol: string | null }
  | { type: 'lambda' }
  | { type: 'name'; id: string; text: string }
  | { type: 'cell'; id: string; symbol: string | null; text: string }
  | { type: 'letters'; text: string }

export type Action = Change | { type: 'pick'; id: string } | { type: 'let go' | 'leave' | 'undo' | 'redo' }

export const LONGEST_NAME = 5

// What separates the names in a cell, so none of it can be in a name.
const BETWEEN = /[\s,{}]+/g

export const nameField = (id: string) => `name ${id}`
export const cellField = (id: string, symbol: string | null) => `cell ${id} ${symbol ?? ''}`

export const begin = (now: Drawing): Editing => ({ now, past: [], future: [], picked: [], typing: null })

export const empty = (letters: readonly string[]): Drawing =>
  ({ states: [{ id: 's0', name: 'A' }], start: 's0', accept: [], moves: [], letters: [...letters], lambda: false })

export const symbolsOf = (d: Drawing): (string | null)[] => (d.lambda ? [...d.letters, null] : d.letters)

export function machineOf(d: Drawing): Automaton {
  const symbols = new Set(symbolsOf(d))
  return {
    states: d.states.map(({ id }) => ({ id })),
    transitions: d.moves.filter(m => !m.stray && symbols.has(m.symbol)).map(({ from, to, symbol }) => ({ from, to, symbol })),
    startState: d.start,
    acceptStates: d.accept,
    alphabet: new Set(d.letters),
  }
}

// Without names, or with ones that don't fit a station, the states are called A, B, C
// along the map.
export function drawingOf(machine: Automaton, names?: ReadonlyMap<string, string>): Drawing {
  const listed = [...new Set(machine.states.map(s => s.id))]
  const given = listed.map(old => names?.get(old) ?? '')
  const fit = new Set(given).size === given.length && given.every(name => name !== '' && name === clean(name))
  const order = fit ? listed : rowOrder(machine)
  const ids = new Map(order.map((old, i) => [old, `s${i}`]))
  const id = (old: string) => ids.get(old)!
  return findStates({
    states: order.map((old, i) => ({ id: id(old), name: fit ? given[i] : letterName(i) })),
    start: id(machine.startState),
    accept: machine.acceptStates.map(id),
    moves: machine.transitions.map(({ from, symbol, to }) => ({ from: id(from), symbol, to: id(to) })),
    letters: [...machine.alphabet].sort(),
    lambda: machine.transitions.some(t => t.symbol === null),
  })
}

export function cellText(d: Drawing, id: string, symbol: string | null): string {
  return d.moves
    .filter(m => m.from === id && m.symbol === symbol)
    .map(m => (m.stray ? m.to : d.states.find(s => s.id === m.to)!.name))
    .join(', ')
}

export function edit(e: Editing, action: Action): Editing {
  const become = (now: Drawing, rest: Partial<Editing>): Editing => ({ ...e, now, typing: null, ...rest })
  // Somebody halfway through a move can add the state it goes to, or take a letter back.
  const stillPicked = (now: Drawing) => (e.picked.every(id => now.states.some(s => s.id === id)) ? e.picked : [])

  switch (action.type) {
    case 'pick':
      return { ...e, picked: e.picked.length === 1 ? [e.picked[0], action.id] : [action.id] }
    case 'let go':
      return { ...e, picked: [] }
    case 'leave':
      return become(tidy(e.now), {})
    case 'undo': {
      const now = e.past[e.past.length - 1]
      return now ? become(now, { past: e.past.slice(0, -1), future: [e.now, ...e.future], picked: stillPicked(now) }) : e
    }
    case 'redo': {
      const [now, ...future] = e.future
      return now ? become(now, { past: [...e.past, e.now], future, picked: stillPicked(now) }) : e
    }
  }

  const now = change(e.now, action, e.picked)
  const changed = now !== e.now
  const typed = fieldOf(action)
  const saved = typed !== null && e.typing?.field === typed.field && e.typing.saved
  return become(now, {
    past: changed && !saved ? [...e.past, e.now] : e.past,
    future: changed ? [] : e.future,
    picked: action.type === 'add' || action.type === 'toggle' ? e.picked : [],
    typing: typed && { ...typed, saved: saved || changed },
  })
}

function fieldOf(action: Change): { field: string; text: string } | null {
  switch (action.type) {
    case 'name': return { field: nameField(action.id), text: clean(action.text) }
    case 'cell': return { field: cellField(action.id, action.symbol), text: action.text }
    case 'letters': return { field: 'letters', text: action.text }
    default: return null
  }
}

function change(d: Drawing, action: Change, picked: readonly string[]): Drawing {
  switch (action.type) {
    case 'load':
      return action.drawing

    case 'add': {
      const id = firstFree(n => `s${n}`, d.states.map(s => s.id))
      const name = firstFree(letterName, d.states.map(s => s.name))
      return findStates({ ...d, states: [...d.states, { id, name }] })
    }

    // A machine has to start somewhere, so the last state stays.
    case 'remove': {
      const states = d.states.filter(s => s.id !== action.id)
      if (states.length === 0) return d
      return {
        ...d, states,
        start: d.start === action.id ? states[0].id : d.start,
        accept: d.accept.filter(id => id !== action.id),
        moves: d.moves.filter(m => m.from !== action.id && (m.stray || m.to !== action.id)),
      }
    }

    case 'start':
      return { ...d, start: action.id }

    case 'accept':
      return { ...d, accept: d.accept.includes(action.id) ? d.accept.filter(id => id !== action.id) : [...d.accept, action.id] }

    case 'toggle': {
      const [from, to] = picked
      const { symbol } = action
      const same = (m: Move) => !m.stray && m.from === from && m.to === to && m.symbol === symbol
      return {
        ...d, lambda: d.lambda || symbol === null,
        moves: d.moves.some(same) ? d.moves.filter(m => !same(m)) : [...d.moves, { from, symbol, to }],
      }
    }

    case 'lambda':
      return { ...d, lambda: !d.lambda, moves: d.moves.filter(m => m.symbol !== null) }

    case 'name': {
      const name = clean(action.text)
      if (name === '' || d.states.some(s => s.name === name)) return d
      return { ...d, states: d.states.map(s => (s.id === action.id ? { ...s, name } : s)) }
    }

    case 'cell': {
      const { id: from, symbol } = action
      const typed = action.text.split(BETWEEN).filter(Boolean).map((to): Move => ({ from, symbol, to, stray: true }))
      const here = (m: Move) => m.from === from && m.symbol === symbol
      const at = d.moves.findIndex(here)
      const others = d.moves.filter(m => !here(m))
      const cut = at === -1 ? others.length : at
      const next = findStates({ ...d, moves: [...others.slice(0, cut), ...typed, ...others.slice(cut)] })
      return cellText(next, from, symbol) === cellText(d, from, symbol) ? d : next
    }

    case 'letters': {
      const letters = [...new Set([...action.text].filter(isLetter))].sort()
      return letters.join() === d.letters.join() ? d : { ...d, letters }
    }
  }
}

// Points every typed name at its state, if there is one by now, and keeps one of each move.
function findStates(d: Drawing): Drawing {
  const found = new Map<string, Move>()
  for (const m of d.moves) {
    const state = m.stray && (
      d.states.find(s => s.name === m.to) ?? d.states.find(s => s.name.toLowerCase() === m.to.toLowerCase())
    )
    const move = state ? { from: m.from, symbol: m.symbol, to: state.id } : m
    found.set([move.from, move.symbol, move.stray, move.to].join(' '), move)
  }
  return withMoves(d, [...found.values()])
}

// While somebody retypes the alphabet, moves on a letter that is gone for a moment wait
// for it. Once they leave the field, those go too.
function tidy(d: Drawing): Drawing {
  return findStates(withMoves(d, d.moves.filter(m => m.symbol === null || d.letters.includes(m.symbol))))
}

// The same drawing when no move changed, so a run doesn't start over for nothing.
function withMoves(d: Drawing, moves: Move[]): Drawing {
  return moves.length === d.moves.length && moves.every((m, i) => m === d.moves[i]) ? d : { ...d, moves }
}

function clean(name: string): string {
  return [...name.replace(BETWEEN, '')].slice(0, LONGEST_NAME).join('')
}

function firstFree(make: (n: number) => string, used: string[]): string {
  let n = 0
  while (used.includes(make(n))) n++
  return make(n)
}
