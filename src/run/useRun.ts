import { useEffect, useMemo, useState } from 'react'
import type { Automaton } from '@/core/automata/types'
import { runString, type Moment, type Run } from './run'

const BEAT = 780

export interface Running {
  run: Run | null
  // How many letters have been read.
  place: number
  moment: Moment | null
  going: boolean
  done: boolean
  start: () => void
  stop: () => void
}

// Runs a string through a machine one letter at a time. A new string or a new machine
// starts over by itself.
export function useRun(machine: Automaton | null, word: string, held = false): Running {
  const run = useMemo(() => (machine ? runString(machine, word) : null), [machine, word])
  const [place, setPlace] = useState(0)
  const [going, setGoing] = useState(!held)
  const [seen, setSeen] = useState(run)
  if (seen !== run) {
    setSeen(run)
    setPlace(0)
    setGoing(!held)
  }

  const letters = run ? run.moments.length - 1 : 0
  useEffect(() => {
    if (!going || held || !run) return
    const timer = setTimeout(() => {
      if (place >= letters) setGoing(false)
      else setPlace(place + 1)
    }, place === 0 ? 1.4 * BEAT : BEAT)
    return () => clearTimeout(timer)
  }, [going, held, run, place, letters])

  return {
    run, place, going: going && !held,
    moment: run?.moments[Math.min(place, letters)] ?? null,
    done: place >= letters,
    start: () => {
      if (place >= letters) setPlace(0)
      setGoing(true)
    },
    stop: () => setGoing(false),
  }
}
