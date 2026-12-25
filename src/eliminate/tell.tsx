import { Fragment, type JSX, type ReactNode } from 'react'
import type { RegexNode } from '@/core/regex/ast'
import type { LineColours } from '@/map/lines'
import { regexWidth } from '@/map/regexSign'
import { And } from '@/ui/And'
import { Letters } from '@/ui/Letters'
import { END, letters, START, type Way } from './takeOut'

export interface Words {
  name: (id: string) => string
  format: (regex: RegexNode) => string
  colours: LineColours
}

// A sentence stops being one with a longer regex than this in it. The table has it whole.
const LONGEST = 240

export function Place({ id, name }: { id: string; name: (id: string) => string }): JSX.Element {
  return id === START ? <>the start</> : id === END ? <>the end</> : <b>{name(id)}</b>
}

export function SetUpTold({ dropped, joined, words }: { dropped: string[]; joined: RegexNode | null; words: Words }): JSX.Element {
  return (
    <>
      It gets a new start and a new end, so every state with a letter can go.
      {joined && <> Letters that run between the same two states share one label, like <Letters text={words.format(joined)} colours={words.colours} />.</>}
      {dropped.length > 0 && <> <And items={dropped.map(id => <b key={id}>{words.name(id)}</b>)} /> can’t lead to an accepting state, so {dropped.length === 1 ? 'it’s' : 'they’re'} already out.</>}
    </>
  )
}

export function WayTold({ way, state, gone, words: { name, format, colours } }: { way: Way; state: string; gone: boolean; words: Words }): JSX.Element {
  const text = (regex: RegexNode) => <Letters text={format(regex)} colours={colours} />
  const long = (regex: RegexNode | null) => regex !== null && regexWidth(format(regex)) > LONGEST
  const between = <><Place id={way.from} name={name} /> to <Place id={way.to} name={name} /></>
  if (gone) {
    return <><b>{name(state)}</b> is out. The label from {between} is now {long(way.now) ? `${letters(way.now)} letters long` : text(way.now)}.</>
  }
  if ([way.into, way.loop, way.out, way.had].some(long)) {
    return (
      <>
        <b>{name(state)}</b> goes next. From {between} through it you read the label going in, {way.loop && 'then its loop any number of times, '}then the label going out.
        {way.had && ' What already went straight there joins on with a union.'} That comes to {letters(way.now)} letters.
      </>
    )
  }

  // The star brings the brackets a longer loop needs, and "any number of" stands for it.
  const loop = way.loop && format({ type: 'star', child: way.loop }).slice(0, -1)
  const parts: ReactNode[] = [
    way.into.type !== 'empty' && text(way.into),
    loop && <>any number of <Letters text={loop} colours={colours} /></>,
    way.out.type !== 'empty' && text(way.out),
  ].filter(Boolean)
  return (
    <>
      <b>{name(state)}</b> goes next. From {between} through it you read{' '}
      {parts.length === 0 ? 'nothing' : parts.map((part, i) => <Fragment key={i}>{i > 0 && ', then '}{part}</Fragment>)}.
      {way.had && <> You could already go straight there on {text(way.had)}, so the label becomes {text(way.now)}.</>}
    </>
  )
}
