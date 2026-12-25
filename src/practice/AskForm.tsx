import { useMemo, useState, type JSX } from 'react'
import type { ChallengeType } from '@/core/challenges/types'
import { parse } from '@/core/regex/parser'
import { lineColours } from '@/map/lines'
import { useNotation } from '@/notation/useNotation'
import { LetterField } from '@/ui/LetterField'
import { askedIn, hashOf, problem, type Asked, type Draft } from './asked'
import { check } from './check'
import { sentQuestion } from './questions'
import './ask-form.css'

const TYPES: { type: ChallengeType; name: string }[] = [
  { type: 'dfa', name: 'a DFA' },
  { type: 'nfa', name: 'an NFA' },
  { type: 'regex', name: 'a regex' },
]

const EXAMPLE = {
  text: 'The strings over a and b that never have two b’s in a row',
  answer: parse('(a+ba)*(b+λ)'),
}

export function AskForm({ draft, onDraft }: { draft: Draft; onDraft: (draft: Draft) => void }): JSX.Element {
  const { mode, format } = useNotation()
  const [said, say] = useState('')
  const asked = useMemo(() => askedIn(draft, mode), [draft, mode])
  const wrong = useMemo(() => problem(asked) ?? unanswerable(asked), [asked])
  const write = (change: Partial<Draft>) => {
    onDraft({ ...draft, ...change })
    say('')
  }
  const link = `${location.origin}/challenges${hashOf(asked)}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      say('Link copied.')
    } catch {
      say(link)
    }
  }

  return (
    <form className="ask" onSubmit={e => { e.preventDefault(); if (!wrong) copy() }}>
      <h1>Set your own question</h1>
      <p>Write the question and a regex for the answer, and you get a link to hand out. Whoever opens it answers right here.</p>
      <label>
        The question
        <textarea value={draft.text} onChange={e => write({ text: e.target.value })} rows={2} placeholder={EXAMPLE.text} />
      </label>
      <LetterField
        id="ask-answer" label="The answer, as a regex" value={draft.answer} onChange={answer => write({ answer })}
        colours={lineColours(asked.letters)} size="medium" hint={format(EXAMPLE.answer).replace(/ /g, '')}
      />
      <div className="ask-row">
        <fieldset>
          <legend>They answer with</legend>
          {TYPES.map(({ type, name }) => (
            <label key={type}><input type="radio" name="answer-type" checked={draft.type === type} onChange={() => write({ type })} /> {name}</label>
          ))}
        </fieldset>
        <label>
          Alphabet
          <input value={draft.alphabet} onChange={e => write({ alphabet: e.target.value })} placeholder="the letters in the regex" size={22} />
        </label>
      </div>
      <p>The answer is inside the link, where anybody who goes looking can find it. That’s fine for practice. Don’t use it for marks.</p>
      <div className="row">
        <button type="submit" className="button button-main" disabled={wrong !== null}>Copy the link</button>
        {wrong === null && <a href={link} target="_blank" rel="noreferrer">Open it in a new tab</a>}
      </div>
      <p role="status" className="ask-said">{said || wrong}</p>
    </form>
  )
}

// The page has to be able to check an answer, so it tries the teacher's own.
function unanswerable(asked: Asked): string | null {
  const verdict = check({ kind: 'regex', src: asked.answer }, { ...sentQuestion(asked).exercise, type: 'regex' })
  return verdict.is === 'unreadable' ? verdict.why : null
}
