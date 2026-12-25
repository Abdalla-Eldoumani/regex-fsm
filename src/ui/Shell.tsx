import { Suspense, useEffect, type JSX } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useNotation } from '@/notation/useNotation'
import './shell.css'

const PAGES = [
  ['/', 'Build'],
  ['/multi', 'All three'],
  ['/editor', 'Draw'],
  ['/challenges', 'Practice'],
  ['/closure', 'Combine'],
  ['/n2r', 'Back to a regex'],
  ['/pumping', 'Pumping lemma'],
] as const

export function Shell(): JSX.Element {
  const { pathname } = useLocation()
  useEffect(() => {
    const page = PAGES.find(([to]) => to === pathname && to !== '/')
    document.title = page ? `${page[1]} | Regex FSM` : 'Regex FSM'
  }, [pathname])

  return (
    <>
      <a className="skip" href="#main">Skip to the page</a>
      <header className="shell-head">
        <NavLink to="/" className="shell-name">
          <svg viewBox="0 0 64 40" aria-hidden="true">
            <path d="M2 20h15" />
            <path className="shell-name-head" d="M24 20L11 12l3 8-3 8z" />
            <circle cx="43" cy="20" r="17" />
            <circle cx="43" cy="20" r="10" />
          </svg>
          Regex FSM
        </NavLink>
        <nav aria-label="Pages">
          {PAGES.map(([to, name]) => <NavLink key={to} to={to} end={to === '/'}>{name}</NavLink>)}
        </nav>
        <NotationSwitch />
      </header>
      <div id="main" tabIndex={-1}>
        <Suspense fallback={<p className="shell-wait">Loading</p>}>
          <Outlet />
        </Suspense>
      </div>
      <footer className="shell-foot">
        <p>Made by Abdalla Eldoumani and Ibrahim Ahmed.</p>
        <a href="https://github.com/Abdalla-Eldoumani/regex-fsm">Source on GitHub</a>
      </footer>
    </>
  )
}

// Courses write the same two things differently, so the switch shows them.
function NotationSwitch(): JSX.Element {
  const { mode, setMode } = useNotation()
  return (
    <fieldset className="shell-notation">
      <legend className="sr-only">Notation</legend>
      {([['course', 'a+b', 'λ'], ['textbook', 'a|b', 'ε']] as const).map(([value, union, empty]) => (
        <label key={value}>
          <input type="radio" name="notation" value={value} checked={mode === value} onChange={() => setMode(value)} />
          <span>{union}, {empty}</span>
        </label>
      ))}
    </fieldset>
  )
}
