import { useEffect, useState, type JSX, type ReactNode } from 'react'
import { NONREGULAR_LANGUAGES, type NonRegularLanguage } from '@/core/pumping/nonRegularLanguages'
import { LetterField } from '@/ui/LetterField'
import { Mark } from '@/ui/Mark'
import { COLOURS } from './colours'
import { TOLD } from './languages'
import { allowed, cutUp, goRound, type Cut } from './round'
import { Strip } from './Strip'
import { Word } from './Word'
import './pumping.css'

// The site picks another one every round.
const P = [4, 5, 3, 6]
const PAUSE = 2200

function problem(language: NonRegularLanguage, p: number, word: string): ReactNode {
  if (allowed(language, p, word)) return null
  if (!language.member(word)) return <><Word text={word} /> isn’t in the language. {TOLD[language.id].why(word)}</>
  if (word.length < p) return `${word === '' ? 'The empty string is in the language, but it’s' : 'That’s'} shorter than ${p} letters.`
  return 'That’s too long to draw.'
}

export default function Pumping(): JSX.Element {
  const [id, setId] = useState(NONREGULAR_LANGUAGES[0].id)
  const [round, setRound] = useState(0)
  const [word, setWord] = useState('aaabbb')
  const [cut, setCut] = useState<Cut | null>(null)
  const [times, setTimes] = useState<number | null>(null)
  const [wrong, setWrong] = useState<ReactNode>(null)
  const [watching, setWatching] = useState(false)

  const language = NONREGULAR_LANGUAGES.find(l => l.id === id)!
  const p = P[round % P.length]
  const over = cut !== null && times !== null && times !== 1 && (cut.breaksAt === null || !language.member(goRound(cut, times)))

  const most = Math.max(4, cut?.breaksAt ?? 0)

  const again = (next: string) => {
    setWord(next)
    setCut(null)
    setTimes(null)
    setWrong(null)
    setWatching(false)
  }
  const hand = () => {
    const wrongNow = problem(language, p, word)
    setWrong(wrongNow)
    if (!wrongNow) setCut(cutUp(language, p, word))
  }
  const watch = () => {
    again(language.witness(p))
    setWatching(true)
  }

  useEffect(() => {
    if (!watching) return
    const timer = setTimeout(() => {
      if (!cut) return setCut(cutUp(language, p, word))
      // Twice around shows the string growing, so it goes first when it works.
      setTimes(language.member(goRound(cut, 2)) ? cut.breaksAt : 2)
      setWatching(false)
    }, PAUSE)
    return () => clearTimeout(timer)
  }, [watching, cut, language, p, word])

  return (
    <main className="page pumping">
      <h1>This site says these three languages are regular. Use the pumping lemma to show they aren’t.</h1>
      <fieldset className="pumping-languages">
        <legend className="sr-only">Language</legend>
        {NONREGULAR_LANGUAGES.map(l => (
          <label key={l.id}>
            <input type="radio" name="language" checked={l.id === id} onChange={() => { setId(l.id); again('') }} />
            <span>
              <span className="pumping-name">{TOLD[l.id].name}</span>
              {TOLD[l.id].says}
              <span className="pumping-first">{TOLD[l.id].first.map(w => <Word key={w} text={w} />)}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <ol className="turns" aria-live="polite">
        <Turn who="The site">
          <p>There’s a machine for this language. Mine has {p} states, so p is {p}.</p>
        </Turn>
        <Turn who="You">
          {cut ? <p>My string is <Word text={word} />.</p> : (
            <form onSubmit={e => { e.preventDefault(); setWatching(false); hand() }}>
              <LetterField id="string" label={`Pick a string from the language with at least ${p} letters.`} size="medium" value={word} onChange={value => { setWatching(false); setWord(value); setWrong(null) }} colours={COLOURS} describedBy="string-note" />
              <p id="string-note" className="pumping-wrong" role="status">{wrong}</p>
              <div className="row">
                <button type="submit" className="button button-main">Hand it over</button>
                <button type="button" className="button" onClick={watching ? () => setWatching(false) : watch}>{watching ? 'Stop' : 'Watch it played'}</button>
              </div>
            </form>
          )}
        </Turn>
        {cut && (
          <Turn who="The site">
            <p>
              Reading the first {p} letters, my machine comes back to a state it was in before. y is what it reads on the way around.
              {cut.x === '' && ' There’s no x, because it starts on the loop.'}
            </p>
            <Strip split={cut} times={times ?? 1} most={most} />
          </Turn>
        )}
        {cut && (
          <Turn who="You">
            <p id="times">Pick how many times it goes around.</p>
            <div className="pumping-times" role="radiogroup" aria-labelledby="times">
              {Array.from({ length: most + 1 }, (_, n) => (
                <label key={n}>
                  <input type="radio" name="times" checked={times === n} onChange={() => { setWatching(false); setTimes(n) }} />
                  <span>{n}</span>
                </label>
              ))}
            </div>
          </Turn>
        )}
        {cut && times !== null && (
          <Turn who="The check">
            <Checked language={language} cut={cut} times={times} />
          </Turn>
        )}
        {over && (
          <Turn who={cut.breaksAt === null ? 'The site wins' : 'You win'}>
            {cut.breaksAt === null ? <SiteWins p={p} /> : <YouWin language={language} p={p} />}
            <div className="row">
              <button type="button" className="button" onClick={() => again('')}>Pick another string</button>
              <button type="button" className="button" onClick={() => { setRound(round + 1); again('') }}>Play again with p = {P[(round + 1) % P.length]}</button>
            </div>
          </Turn>
        )}
      </ol>
    </main>
  )
}

function Turn({ who, children }: { who: string; children: ReactNode }): JSX.Element {
  return (
    <li>
      <h2>{who}</h2>
      <div>{children}</div>
    </li>
  )
}

function Checked({ language, cut, times }: { language: NonRegularLanguage; cut: Cut; times: number }): JSX.Element {
  if (times === 1) return <p>Once is the string you picked. Try another number.</p>
  const word = goRound(cut, times)
  const stays = language.member(word)
  return (
    <p>
      <Mark yes={stays} /> <Word text={word} /> {stays ? 'is still in the language.' : 'isn’t in the language.'} {TOLD[language.id].why(word)}
      {stays && cut.breaksAt !== null && ' Try another number.'}
    </p>
  )
}

function YouWin({ language, p }: { language: NonRegularLanguage; p: number }): JSX.Element {
  return (
    <>
      <p>The machine still ends where it ended before, so it accepts a string it shouldn’t. No other cut does better, so a machine with {p} states can’t work.</p>
      <p>That was only p = {p}. A proof needs a string for every p, and it has to beat every cut. {TOLD[language.id].proof}</p>
    </>
  )
}

function SiteWins({ p }: { p: number }): JSX.Element {
  return (
    <>
      <p>However often it goes around, the string stays in the language, so my machine is right to accept it.</p>
      <p>That doesn’t make the language regular. It only means this string can’t show that it isn’t. Pick one where the rest has to match the first {p} letters.</p>
    </>
  )
}
