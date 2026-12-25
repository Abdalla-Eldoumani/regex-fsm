import fc from 'fast-check'
import { expect, test } from 'vitest'
import { asuDirectDFA } from '@/core/algorithms/asuDirect'
import { brzozowskiDFA } from '@/core/algorithms/brzozowski'
import { simulateDFA, simulateNFA } from '@/core/algorithms/simulate'
import { nfaToDFA } from '@/core/algorithms/subset'
import { buildNFA } from '@/core/algorithms/thompson'
import type { RegexNode } from '@/core/regex/ast'
import { minimizeSteps } from '@/core/steps/minimizeSteps'
import { allStrings, regexArb } from './utils'

// JavaScript's own regex engine is the judge, so no code from this repo marks its own work.
function toRegExp(node: RegexNode): string {
  switch (node.type) {
    case 'symbol': return node.value
    case 'empty': return '(?:)'
    case 'emptyset': return '[]'
    case 'concat': return toRegExp(node.left) + toRegExp(node.right)
    case 'union': return `(?:${toRegExp(node.left)}|${toRegExp(node.right)})`
    case 'star': return `(?:${toRegExp(node.child)})*`
    case 'plus': return `(?:${toRegExp(node.child)})+`
    case 'optional': return `(?:${toRegExp(node.child)})?`
  }
}

test('all five machines give the answer RegExp gives', () => {
  const letters = new Set(['a', 'b'])
  const words = allStrings(letters, 7)
  const wrong: string[] = []
  let answers = 0

  const trees = fc.sample(regexArb(), { seed: 351, numRuns: 1000 })
  for (const tree of trees) {
    const source = `^${toRegExp(tree)}$`
    const judge = new RegExp(source)
    const nfa = buildNFA(tree)
    const dfa = nfaToDFA(nfa, letters)
    const dfas = {
      'subset construction': dfa,
      'smallest': minimizeSteps(dfa).dfa,
      'syntax tree': asuDirectDFA(tree, letters).dfa,
      'derivatives': brzozowskiDFA(tree, letters).dfa,
    }
    for (const word of words) {
      const right = judge.test(word)
      if (simulateNFA(nfa, word).accepted !== right) wrong.push(`NFA of ${source} on "${word}"`)
      for (const [name, machine] of Object.entries(dfas)) {
        if (simulateDFA(machine, word).accepted !== right) wrong.push(`${name} of ${source} on "${word}"`)
      }
      answers += 1 + Object.keys(dfas).length
    }
  }

  expect(wrong.slice(0, 5)).toEqual([])
  // eslint-disable-next-line no-console
  console.log(`${trees.length} random expressions, ${answers.toLocaleString('en')} answers, and RegExp agrees with all of them`)
})
