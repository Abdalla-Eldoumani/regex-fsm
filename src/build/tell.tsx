import type { ReactNode } from 'react'
import { Letters } from '@/ui/Letters'
import type { LineColours } from '@/map/lines'
import type { Built, Frame } from './machines'

interface Context {
  built: Built
  text: string
  colours: LineColours
  lambda: string
}

// What happens at this step, in one or two sentences.
export function tell(frame: Frame, { built, text, colours, lambda }: Context): ReactNode {
  const dfa = (id: string) => <b>{built.dfa.names.get(id) ?? id}</b>
  const nfaSet = (ids: readonly string[]) => braces(ids.map(id => built.nfa?.names.get(id) ?? id))
  const on = (symbol: string) => <Letters text={symbol} colours={colours} />

  if (frame.stage === 'regex') return 'Press Play, or drag along the line.'

  if (frame.stage === 'nfa') {
    const { step } = frame
    const piece = step.span ? <Letters text={text.slice(...step.span)} colours={colours} /> : 'This piece'
    switch (step.rule) {
      case 'letter': return <>{piece} is two states and one move between them.</>
      case 'lambda': return <>{lambda} is two states and a move between them that reads nothing.</>
      case 'emptyset': return <>∅ is two states with no way across.</>
      case 'concat': return <>{piece} joins two pieces. When the first one ends, the second one starts.</>
      case 'union': return <>{piece} splits in two. A new start leads into both pieces, and both lead out to one new end.</>
      case 'star': return <>{piece} goes around its piece as often as you like, or past it without reading anything.</>
      case 'plus': return <>{piece} goes around its piece as often as you like, at least once.</>
      default: return <>{piece} goes through its piece once, or past it.</>
    }
  }

  if (frame.stage === 'dfa') {
    const { step } = frame
    if (step === null) return 'This method goes from the regex to a DFA in one go.'
    if (step.kind === 'subset-start') {
      return <>Before it reads anything, the NFA could already be in any of {nfaSet(step.set)}. That set is one state of the DFA. Call it {dfa(step.state)}.</>
    }
    if (step.closure.length === 0) {
      return <>In {dfa(step.from)}, there's nowhere to go on {on(step.symbol)}. The DFA still needs a move, so it goes to a dead state, {dfa(step.to)}.</>
    }
    return (
      <>
        From {dfa(step.from)}, reading {on(step.symbol)} leads to {nfaSet(step.closure)}.{' '}
        {step.isNew ? <>That's a new set, so it gets a new state, {dfa(step.to)}.</> : <>That's {dfa(step.to)} again.</>}
      </>
    )
  }

  const { step } = frame
  if (step.kind === 'min-unreachable') return <>No string ever gets to {list(step.removed.map(dfa))}, so it goes.</>
  if (step.kind === 'min-start') {
    return step.groups.length === 1
      ? 'Every state gives the same answer, so they start in one group.'
      : 'Start with two groups, the states that accept and the states that don’t.'
  }
  if (step.kind === 'min-split') {
    const { a, aTo, b, bTo } = step.because
    return (
      <>
        {dfa(a)} and {dfa(b)} are in one group, but on {on(step.symbol)} they go to {dfa(aTo)} and {dfa(bTo)}, which are in different groups. So the group splits.
      </>
    )
  }
  const merged = step.groups.filter(g => g.length > 1)
  return merged.length === 0
    ? 'Every state ended up alone in its group, so this DFA was already as small as it gets.'
    : <>Nothing splits any more. {list(merged.map(g => list(g.map(dfa))), ', ')} can’t be told apart, so {merged.length === 1 && merged[0].length === 2 ? 'the two become one state' : 'each group becomes one state'}.</>
}

function braces(names: string[]): ReactNode {
  return <span className="set">{'{'}{names.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).join(', ')}{'}'}</span>
}

function list(items: ReactNode[], between = ', '): ReactNode {
  return items.map((item, i) => (
    <span key={i}>{i === 0 ? '' : i === items.length - 1 ? ' and ' : between}{item}</span>
  ))
}
