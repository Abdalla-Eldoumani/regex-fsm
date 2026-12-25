import { useEffect, useRef, type JSX, type PointerEvent } from 'react'
import './stage-line.css'

export interface Stop {
  label: string
  at: number
}

interface Props {
  label: string
  stops: readonly Stop[]
  value: number
  onChange: (value: number) => void
  playing: boolean
  onPlay: (playing: boolean) => void
  // What the slider says out loud at this step.
  valueText: string
  // What the button says at the last stop.
  again?: string
}

const BEAT = 900

// The steps of a construction as one line. The stops are the finished machines, spaced
// evenly, and the ticks between them are the steps.
export function StageLine({ label, stops, value, onChange, playing, onPlay, valueText, again = 'Build it again' }: Props): JSX.Element {
  const track = useRef<HTMLDivElement>(null)
  const last = stops[stops.length - 1].at
  const legs = Math.max(stops.length - 1, 1)

  const place = (n: number) => {
    const leg = Math.max(stops.findIndex(s => s.at >= n) - 1, 0)
    const [a, b] = [stops[leg], stops[leg + 1] ?? stops[leg]]
    return ((leg + (b.at > a.at ? (n - a.at) / (b.at - a.at) : 0)) / legs) * 100
  }

  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => {
      if (value >= last) onPlay(false)
      else onChange(value + 1)
    }, BEAT)
    return () => clearTimeout(timer)
  }, [playing, value, last, onChange, onPlay])

  const go = (n: number) => {
    onPlay(false)
    onChange(Math.min(Math.max(n, 0), last))
  }

  const drag = (e: PointerEvent) => {
    if (e.type === 'pointerdown') track.current!.setPointerCapture(e.pointerId)
    else if (!track.current!.hasPointerCapture(e.pointerId)) return
    const { left, width } = track.current!.getBoundingClientRect()
    const at = Math.min(Math.max(((e.clientX - left) / width) * legs, 0), legs)
    const leg = Math.min(Math.floor(at), legs - 1)
    const [a, b] = [stops[leg], stops[leg + 1] ?? stops[leg]]
    go(Math.round(a.at + (at - leg) * (b.at - a.at)))
  }

  return (
    <div className="stage-line">
      <div className="stage-line-map">
        <input type="range" min={0} max={last} value={value} onChange={e => go(Number(e.target.value))} aria-label={label} aria-valuetext={valueText} />
        <div className="stage-line-track" ref={track} onPointerDown={drag} onPointerMove={drag} aria-hidden="true">
          <div className="stage-line-rail" />
          <div className="stage-line-rail" data-done="" style={{ width: `${place(value)}%` }} />
          {last <= 120 && Array.from({ length: last + 1 }, (_, i) => <i key={i} style={{ left: `${place(i)}%` }} data-done={i <= value ? '' : undefined} />)}
          {stops.map(s => <b key={s.label} style={{ left: `${place(s.at)}%` }} data-done={s.at <= value ? '' : undefined} />)}
          <span style={{ left: `${place(value)}%` }} />
        </div>
        <ol>
          {stops.map((s, i) => (
            <li key={s.label} style={{ left: `${place(s.at)}%` }} data-end={i === 0 ? 'first' : i === legs ? 'last' : undefined}>
              <button type="button" onClick={() => go(s.at)} aria-current={value === s.at ? 'step' : undefined}>{s.label}</button>
            </li>
          ))}
        </ol>
      </div>
      <div className="stage-line-controls">
        <button type="button" onClick={() => go(value - 1)} disabled={value === 0} aria-label="Step back">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-8 7 8 7" /></svg>
        </button>
        <button type="button" className="stage-line-play" onClick={() => { if (!playing && value >= last) onChange(0); onPlay(!playing) }}>
          {playing ? 'Pause' : value >= last ? again : 'Play'}
        </button>
        <button type="button" onClick={() => go(value + 1)} disabled={value === last} aria-label="Step forward">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l8 7-8 7" /></svg>
        </button>
      </div>
    </div>
  )
}
