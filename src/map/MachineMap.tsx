import type { CSSProperties, JSX } from 'react'
import { useEffect, useId, useRef } from 'react'
import { DEAD, INK, WALK, type LineColours } from './lines'
import type { MapModel, Route, Sign, Station } from './layout'
import { LETTER, PLATE, regexCells, regexWidth } from './regexSign'
import './map.css'

export interface Shown {
  stations: ReadonlySet<string>
  routes: ReadonlySet<number>
}

interface Props {
  model: MapModel
  colours: LineColours
  names: ReadonlyMap<string, string>
  label: string
  lambda: string
  // Left out, everything is drawn.
  shown?: Shown
  // Draw what isn't there yet as a faint plan.
  planned?: boolean
  // States the run could be in, or the ones a step talks about.
  here?: readonly string[]
  // Moves just taken. Changing `beat` sends the trains again.
  riding?: readonly number[]
  beat?: string | number
  // When a step is about a few moves, the rest step back.
  about?: readonly number[]
  // The group each state is in while the DFA is being made smaller.
  groupOf?: ReadonlyMap<string, number>
  hideDead?: boolean
  maxScale?: number
  onPick?: (id: string) => void
  picked?: readonly string[]
  // States that can't be picked.
  still?: readonly string[]
}

const LINE = 6
const HEAD = 'M0 0L-13 -8L-10 0L-13 8Z'
const SMALL_HEAD = 'M0 0L-9 -5L-7 0L-9 5Z'
const GROUP_SHADES = ['#e6ecf2', '#d3dde7', '#eff3f6', '#c2cfdc']
const ZONE_TOP = 28
const EDGE = 40

export function MachineMap({
  model, colours, names, label, lambda, shown, planned = false, here = [], riding = [], beat, about, groupOf, hideDead = false, maxScale = 1.5, onPick, picked = [], still = [],
}: Props): JSX.Element {
  const id = useId()
  const dead = model.stations.find(s => s.dead)?.id
  const visible = (s: Station) => (!shown || shown.stations.has(s.id)) && !(hideDead && s.dead)
  const drawn = (r: Route) => (!shown || shown.routes.has(r.index)) && !(hideDead && r.to === dead)
  const quiet = (r: Route) => r.to === dead
  const paint = (r: Route) => (quiet(r) ? DEAD : r.symbol === null ? WALK : colours.get(r.symbol) ?? INK)

  const routes = model.routes.filter(drawn)
  const drawnIndexes = new Set(routes.map(r => r.index))
  const tracks = new Map<string, Route[]>()
  for (const r of routes) tracks.set(r.track, [...(tracks.get(r.track) ?? []), r])
  // The dead state's lines are painted first, under everything that matters.
  const inOrder = [...tracks.values()].sort((a, b) => Number(quiet(b[0])) - Number(quiet(a[0])))
  const faded = (r: Route) => (about && !about.includes(r.index) ? '' : undefined)
  const { box, entry } = model
  const finished = !shown || (shown.stations.size >= model.stations.length && shown.routes.size >= model.routes.length)

  // On a narrow screen the map is wider than its box, so the box follows the run.
  const scroller = useRef<HTMLDivElement>(null)
  const front = Math.max(...model.stations.filter(s => here.includes(s.id)).map(s => (s.x - box.x) / box.width))
  useEffect(() => {
    const { scrollWidth = 0, clientWidth = 0, scrollLeft = 0 } = scroller.current ?? {}
    const x = front * scrollWidth
    if (scrollWidth <= clientWidth || !Number.isFinite(x)) return
    if (x < scrollLeft + EDGE || x > scrollLeft + clientWidth - EDGE) scroller.current?.scrollTo({ left: x - clientWidth / 2 })
  }, [front])

  return (
    <div ref={scroller} className="map" style={{ '--map-width': `${box.width * maxScale}px`, '--map-least': `${box.width * 0.68}px` } as CSSProperties}>
      <svg role={onPick ? 'group' : 'img'} aria-labelledby={id} viewBox={`${box.x} ${groupOf ? box.y - ZONE_TOP : box.y} ${box.width + (groupOf ? 40 : 0)} ${groupOf ? box.height + ZONE_TOP : box.height}`}>
        <title id={id}>{label}</title>
        {groupOf && <Zones model={model} groupOf={groupOf} />}
        {planned && shown && <Plan model={model} shown={shown} />}
        {inOrder.map(group => (
          <g key={group[0].track} className="map-track">
            {group.map(r => <path key={r.index} d={r.d} className="map-casing" strokeWidth={width(r, quiet(r)) + 4} />)}
            {group.map(r => (
              <path
                key={r.index} d={r.d} className="map-line" pathLength={r.symbol === null ? undefined : 1}
                data-walk={r.symbol === null ? '' : undefined} data-faded={faded(r)}
                stroke={paint(r)} strokeWidth={width(r, quiet(r))}
              />
            ))}
          </g>
        ))}
        {routes.map(r => {
          const head = r.symbol === null || quiet(r) ? SMALL_HEAD : HEAD
          return <path key={r.index} d={head} fill={paint(r)} data-faded={faded(r)} className="map-head" transform={`translate(${r.arrow.x} ${r.arrow.y}) rotate(${r.arrow.angle}) translate(-1 0)`} />
        })}
        {model.signs.map(sign => {
          const live = sign.routes.filter(i => drawnIndexes.has(i))
          if (live.length === 0) return null
          return (
            <SignMark
              key={sign.routes.join()} sign={sign} lambda={lambda} colours={colours} drawn={drawnIndexes}
              size={sign.small ? 8 : model.stations[0].r < 18 ? 10 : 11.5}
              faded={about && !live.some(i => about.includes(i)) ? '' : undefined}
            />
          )
        })}
        {entry && visible(model.stations.find(s => s.start)!) && finished && (
          <g className="map-entry">
            <path d={`M${entry.from.x} ${entry.from.y}H${entry.to.x - 11}`} />
            <path d={HEAD} transform={`translate(${entry.to.x - 2} ${entry.to.y})`} />
          </g>
        )}
        {riding.map(index => {
          const r = model.routes.find(x => x.index === index)
          return r && drawnIndexes.has(index) && <circle key={`${beat} ${index}`} r={8} className="map-train" style={{ offsetPath: `path("${r.d}")` }} />
        })}
        {model.stations.filter(visible).map(s => (
          <StationMark
            key={s.id} s={s} name={names.get(s.id) ?? s.id} here={here.includes(s.id)} picked={picked.includes(s.id)}
            ring={s.accept && finished} onPick={still.includes(s.id) ? undefined : onPick}
          />
        ))}
      </svg>
    </div>
  )
}

function width(r: Route, quiet: boolean): number {
  return r.symbol === null ? 2.5 : quiet ? 2.5 : LINE
}

function StationMark({ s, name, here, picked, ring, onPick }: { s: Station; name: string; here: boolean; picked: boolean; ring: boolean; onPick?: (id: string) => void }): JSX.Element {
  const size = (s.r > 18 ? 18 : 13) - Math.max(0, name.length - 2) * 2.5
  const pick = onPick && {
    role: 'button', tabIndex: 0, 'aria-pressed': picked, 'aria-label': `State ${name}`,
    onClick: () => onPick(s.id),
    onKeyDown: (e: { key: string; preventDefault: () => void }) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      e.preventDefault()
      onPick(s.id)
    },
  }
  return (
    <g className="map-station" style={{ transform: `translate(${s.x}px, ${s.y}px)` }} data-here={here ? '' : undefined} data-picked={picked ? '' : undefined} data-dead={s.dead ? '' : undefined} {...pick}>
      {onPick && <circle r={s.r + 11} className="map-reach" />}
      {ring && <circle r={s.r + 5} className="map-ring" />}
      <circle r={s.r} className="map-disc" strokeWidth={s.r > 18 ? 3 : 2.5} />
      <text dy="0.35em" fontSize={size}>{name}</text>
    </g>
  )
}

interface SignProps {
  sign: Sign
  colours: LineColours
  lambda: string
  size: number
  drawn: ReadonlySet<number>
  faded?: string
}

function SignMark({ sign, colours, lambda, size: r, drawn, faded }: SignProps): JSX.Element {
  const perSymbol = sign.routes.length / sign.symbols.length
  const symbols = sign.symbols.filter((_, i) => sign.routes.slice(i * perSymbol, (i + 1) * perSymbol).some(route => drawn.has(route)))
  if (symbols.length === 1 && symbols[0] === null) {
    return (
      <g className="map-sign" data-faded={faded} transform={`translate(${sign.x} ${sign.y})`}>
        <circle r={8} fill="#fff" />
        <text dy="0.36em" fontSize={14} fill={WALK}>{lambda}</text>
      </g>
    )
  }
  if (symbols.length === 1 && symbols[0]!.length > 1) {
    const width = regexWidth(symbols[0]!)
    return (
      <g className="map-sign" data-faded={faded} transform={`translate(${sign.x} ${sign.y})`}>
        <rect x={-width / 2} y={-PLATE / 2} width={width} height={PLATE} rx={PLATE / 2} fill="#fff" />
        {regexCells(symbols[0]!).map(({ char, x, letter }, i) => letter ? (
          <g key={i} transform={`translate(${x} 0)`}>
            <circle r={LETTER} fill={colours.get(char) ?? INK} />
            <text dy="0.33em" fontSize={LETTER * 1.4} fill="#fff">{char}</text>
          </g>
        ) : <text key={i} x={x} dy="0.34em" fontSize={17} fill={INK}>{char}</text>)}
      </g>
    )
  }
  const step = 2 * r - 1
  const reach = ((symbols.length - 1) * step) / 2
  return (
    <g className="map-sign" data-faded={faded} transform={`translate(${sign.x} ${sign.y})`}>
      <rect x={-reach - r - 2} y={-r - 2} width={2 * (reach + r + 2)} height={2 * r + 4} rx={r + 2} fill="#fff" />
      {symbols.map((symbol, i) => (
        <g key={symbol ?? lambda} transform={`translate(${i * step - reach} 0)`}>
          <circle r={r} fill={symbol === null ? WALK : colours.get(symbol) ?? INK} />
          <text dy="0.33em" fontSize={r * 1.38} fill="#fff">{symbol ?? lambda}</text>
        </g>
      ))}
    </g>
  )
}

function Plan({ model, shown }: { model: MapModel; shown: Shown }): JSX.Element {
  return (
    <g className="map-plan">
      {model.routes.filter(r => !shown.routes.has(r.index)).map(r => <path key={r.index} d={r.d} />)}
      {model.stations.filter(s => !shown.stations.has(s.id)).map(s => <circle key={s.id} cx={s.x} cy={s.y} r={s.r} />)}
    </g>
  )
}

// Groups are drawn like fare zones: a band behind each run of neighbours in one group.
function Zones({ model, groupOf }: { model: MapModel; groupOf: ReadonlyMap<string, number> }): JSX.Element {
  const gap = model.gap ?? 128
  const { y, height } = model.box
  const zones: { group: number; from: number; to: number }[] = []
  for (const s of model.stations) {
    const group = groupOf.get(s.id)
    if (group === undefined) continue
    const last = zones[zones.length - 1]
    if (last?.group === group && last.to === s.x - gap / 2) last.to = s.x + gap / 2
    else zones.push({ group, from: s.x - gap / 2, to: s.x + gap / 2 })
  }
  return (
    <>
      {zones.map(z => (
        <g key={z.from} className="map-zone">
          <rect x={z.from + 2} y={y - ZONE_TOP} width={z.to - z.from - 4} height={height + ZONE_TOP} rx={10} fill={GROUP_SHADES[z.group % GROUP_SHADES.length]} />
          <text x={z.from + 16} y={y - ZONE_TOP + 22}>{z.group + 1}</text>
        </g>
      ))}
    </>
  )
}
