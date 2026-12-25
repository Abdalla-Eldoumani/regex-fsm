import type { JSX } from 'react'
import { lineColours } from '@/map/lines'
import type { Question } from './questions'
import { Mark } from './Verdict'
import { Words } from './Words'
import './question-list.css'

interface Props {
  questions: readonly Question[]
  solved: ReadonlySet<string>
  // The question that's open, or 'ask' for the form.
  id: string
  onOpen: (id: string) => void
}

export function QuestionList({ questions, solved, id, onOpen }: Props): JSX.Element {
  const groups = [...new Set(questions.map(q => q.group))]
  return (
    <nav className="question-list" aria-label="Questions">
      {groups.map(group => (
        <section key={group}>
          <h2>{group}</h2>
          <ul>
            {questions.filter(q => q.group === group).map(q => (
              <li key={q.id}>
                <button type="button" onClick={() => onOpen(q.id)} aria-current={q.id === id || undefined}>
                  <Words text={q.name} colours={lineColours(q.exercise.alphabet)} />
                </button>
                {solved.has(q.id) && <span className="question-list-tick"><Mark right /><span className="sr-only">answered</span></span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <button type="button" onClick={() => onOpen('ask')} aria-current={id === 'ask' || undefined}>Set your own question</button>
    </nav>
  )
}
