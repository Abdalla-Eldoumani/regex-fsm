import type { Automaton } from '@/core/automata/types'
import type { RegexNode } from '@/core/regex/ast'
import { regexWidth, shorten } from './regexSign'

// Where everything on the map goes.
//
// A DFA sits on one row. A move to the next state runs straight along it, a move
// further right goes over the top, and a move back goes underneath. Moves on the
// same letter into the same state share a track, like branches of one line. An NFA
// built from a regex keeps the shape of the regex: a union splits in two, a star
// goes around.

export interface Pt {
  x: number
  y: number
}

export interface Station {
  id: string
  x: number
  y: number
  r: number
  accept: boolean
  start: boolean
  dead: boolean
}

export interface Route {
  // Index into the machine's transitions.
  index: number
  from: string
  to: string
  symbol: string | null
  // Routes in one track merge, so they are painted together.
  track: string
  d: string
  arrow: Pt & { angle: number }
}

// The letters on a track. Letters that travel together share one sign.
export interface Sign extends Pt {
  symbols: (string | null)[]
  routes: number[]
  small?: boolean
}

export interface MapModel {
  // How far apart neighbours are, on a map that is one row.
  gap?: number
  stations: Station[]
  routes: Route[]
  signs: Sign[]
  entry: { from: Pt; to: Pt } | null
  box: { x: number; y: number; width: number; height: number }
}

const DIAGONAL = Math.SQRT1_2
const RING = 5 // from the edge of an accepting state to its second ring

const round = (n: number) => Math.round(n * 100) / 100

// The state a run can never leave: it doesn't accept, and every letter comes back to it.
// One that somebody hasn't drawn any moves from yet isn't dead.
export function deadState(machine: Automaton): string | null {
  const accepts = new Set(machine.acceptStates)
  const leaves = new Set(machine.transitions.filter(t => t.from !== t.to).map(t => t.from))
  const loops = machine.transitions.filter(t => t.from === t.to).map(t => t.from)
  const stays = (id: string) => loops.filter(from => from === id).length >= Math.max(machine.alphabet.size, 1)
  const dead = machine.states.find(s => !accepts.has(s.id) && !leaves.has(s.id) && s.id !== machine.startState && stays(s.id))
  return dead?.id ?? null
}

// Breadth first from the start, letters in order, dead state last.
export function rowOrder(machine: Automaton): string[] {
  const dead = deadState(machine)
  const moves = new Map<string, string[]>()
  for (const t of [...machine.transitions].sort((a, b) => (a.symbol ?? '').localeCompare(b.symbol ?? ''))) {
    moves.set(t.from, [...(moves.get(t.from) ?? []), t.to])
  }
  const seen = new Set<string>()
  const queue = [machine.startState, ...machine.states.map(s => s.id)]
  const order: string[] = []
  const visit = (first: string) => {
    const line = [first]
    while (line.length > 0) {
      const id = line.shift()!
      if (seen.has(id)) continue
      seen.add(id)
      order.push(id)
      line.push(...(moves.get(id) ?? []))
    }
  }
  queue.forEach(visit)
  return dead === null ? order : [...order.filter(id => id !== dead), dead]
}

function roundedPath(points: Pt[], bend: number): string {
  const parts = [`M${round(points[0].x)} ${round(points[0].y)}`]
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]]
    const before = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const after = Math.hypot(c.x - b.x, c.y - b.y) || 1
    const cut = Math.min(bend, before / 2, after / 2)
    const p = { x: b.x - ((b.x - a.x) / before) * cut, y: b.y - ((b.y - a.y) / before) * cut }
    const q = { x: b.x + ((c.x - b.x) / after) * cut, y: b.y + ((c.y - b.y) / after) * cut }
    parts.push(`L${round(p.x)} ${round(p.y)}Q${round(b.x)} ${round(b.y)} ${round(q.x)} ${round(q.y)}`)
  }
  const last = points[points.length - 1]
  return `${parts.join('')}L${round(last.x)} ${round(last.y)}`
}

// Where a straight line from `from` to `to` meets the ring of the state at `centre`.
function arriveAt(from: Pt, to: Pt, centre: Pt, ring: number): Pt & { angle: number } {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1
  const back = { x: (from.x - to.x) / length, y: (from.y - to.y) / length }
  const o = { x: to.x - centre.x, y: to.y - centre.y }
  const dot = o.x * back.x + o.y * back.y
  const reach = -dot + Math.sqrt(Math.max(dot * dot - (o.x * o.x + o.y * o.y - ring * ring), 0))
  return {
    x: round(to.x + back.x * reach),
    y: round(to.y + back.y * reach),
    angle: round((Math.atan2(-back.y, -back.x) * 180) / Math.PI),
  }
}

// Up or down at 45 degrees, along, and back again. Steeper when there is no room.
function hop(a: Pt, b: Pt, y: number): Pt[] {
  const heading = Math.sign(b.x - a.x)
  const room = Math.max((Math.abs(b.x - a.x) - 26) / 2, 6)
  return [
    a,
    { x: a.x + heading * Math.min(Math.abs(y - a.y), room), y },
    { x: b.x - heading * Math.min(Math.abs(y - b.y), room), y },
    b,
  ]
}

interface RowTrack {
  to: number
  side: 1 | -1
  symbols: { symbol: string | null; routes: { index: number; from: number }[] }[]
  sources: number[]
  offset: number
}

const ROW = { gap: 128, r: 21, pitch: 8, first: 52, between: 32, bend: 16, loop: 16 }

// Long labels need the states further apart, so the gap can grow. A state that's in the
// order and not in the machine leaves its place empty.
export function rowLayout(machine: Automaton, order = rowOrder(machine), gap = ROW.gap): MapModel {
  const { r, pitch } = ROW
  const at = new Map(order.map((id, i) => [id, i]))
  const there = new Set(machine.states.map(s => s.id))
  const nextDoor = (i: number) => order.findIndex((id, j) => j > i && there.has(id))
  // A whole regex is cut to the room its line has.
  const cut = (index: number, room: number) => {
    const { symbol } = machine.transitions[index]
    return symbol !== null && symbol.length > 1 ? shorten(symbol, room) : symbol
  }
  const accepts = new Set(machine.acceptStates)
  const dead = deadState(machine)
  const stations = order.map((id, i): Station => ({
    id, x: i * gap, y: 0, r,
    accept: accepts.has(id), start: id === machine.startState, dead: id === dead,
  }))
  const ringOf = (s: Station) => s.r + (s.accept ? RING : 0)

  // Sort every move into: loop, next door, or a track over or under the row. Moves
  // into the dead state are kept apart, and end up on one line between them.
  const loops = new Map<number, number[]>()
  const next = new Map<number, number[]>()
  const intoDead = new Map<number, number[]>()
  const byLine = new Map<string, RowTrack>()
  const inOrder = machine.transitions
    .map((t, index) => ({ ...t, index }))
    .sort((a, b) => (a.symbol ?? '').localeCompare(b.symbol ?? ''))
  for (const t of inOrder) {
    const from = at.get(t.from)
    const to = at.get(t.to)
    if (from === undefined || to === undefined) continue
    if (t.to === dead) intoDead.set(from, [...(intoDead.get(from) ?? []), t.index])
    else if (from === to) loops.set(from, [...(loops.get(from) ?? []), t.index])
    else if (to === nextDoor(from)) next.set(from, [...(next.get(from) ?? []), t.index])
    else {
      const side = to > from ? -1 : 1
      const key = `${t.symbol ?? ''}|${to}|${side}`
      const line = byLine.get(key) ?? { to, side, symbols: [{ symbol: t.symbol, routes: [] }], sources: [], offset: 0 }
      line.symbols[0].routes.push({ index: t.index, from })
      line.sources.push(from)
      byLine.set(key, line as RowTrack)
    }
  }

  // Letters that run between the same states travel side by side.
  const tracks = new Map<string, RowTrack>()
  for (const line of byLine.values()) {
    line.sources.sort((a, b) => a - b)
    const key = `${line.to}|${line.side}|${line.sources.join()}`
    const track = tracks.get(key)
    if (track) track.symbols.push(...line.symbols)
    else tracks.set(key, line)
  }

  // Short tracks sit close to the row and long ones go around them.
  const loopRoom = loops.size > 0 ? 2 * ROW.loop + 14 : 0
  const extent = { above: r, below: r }
  let above = ROW.first + loopRoom
  for (const side of [-1, 1] as const) {
    const lanes: { spans: [number, number][]; thick: number }[] = []
    const lane = new Map<RowTrack, number>()
    const far = (t: RowTrack) => (side === 1 ? Math.max(...t.sources) : Math.min(...t.sources))
    const mine = [...tracks.values()].filter(t => t.side === side)
      .sort((a, b) => Math.abs(far(a) - a.to) - Math.abs(far(b) - b.to) || a.to - b.to)
    for (const track of mine) {
      const span: [number, number] = [Math.min(far(track), track.to), Math.max(far(track), track.to)]
      let i = lanes.findIndex(l => l.spans.every(([lo, hi]) => span[1] <= lo || span[0] >= hi))
      if (i === -1) i = lanes.push({ spans: [], thick: 0 }) - 1
      lanes[i].spans.push(span)
      lanes[i].thick = Math.max(lanes[i].thick, (track.symbols.length - 1) * pitch)
      lane.set(track, i)
    }
    let y = ROW.first + (side === -1 ? loopRoom : 0)
    const heights = lanes.map(l => {
      const here = y
      y += l.thick + ROW.between
      return here
    })
    for (const track of mine) track.offset = heights[lane.get(track)!]
    if (lanes.length > 0) extent[side === -1 ? 'above' : 'below'] = y - ROW.between
    if (side === -1) above = y
  }

  // Tracks that meet at a corner of a state fan out, deepest nearest the middle, so
  // they don't cross on the way in.
  const corners = new Map<string, { track: RowTrack; line: number }[]>()
  const cornerKey = (state: number, side: number, end: 'in' | 'out') => `${state} ${side} ${end}`
  for (const track of tracks.values()) {
    track.symbols.forEach((_, line) => {
      for (const key of [cornerKey(track.to, track.side, 'in'), ...track.sources.map(s => cornerKey(s, track.side, 'out'))]) {
        corners.set(key, [...(corners.get(key) ?? []), { track, line }])
      }
    })
  }
  for (const list of corners.values()) {
    list.sort((a, b) => a.track.offset + a.line * pitch - (b.track.offset + b.line * pitch))
  }
  const fan = (key: string, track: RowTrack, line: number) => {
    const list = corners.get(key)!
    const place = list.findIndex(e => e.track === track && e.line === line)
    const tight = Math.min(pitch, (2 * r - 10) / Math.max(list.length - 1, 1))
    return ((place - (list.length - 1) / 2) * tight) / DIAGONAL
  }

  const routes: Route[] = []
  const signs: Sign[] = []
  const add = (index: number, track: string, points: Pt[], bend = ROW.bend) => {
    const t = machine.transitions[index]
    const target = stations[at.get(t.to)!]
    routes.push({
      index, from: t.from, to: t.to, symbol: t.symbol, track,
      d: roundedPath(points, bend),
      arrow: arriveAt(points[points.length - 2], points[points.length - 1], target, ringOf(target)),
    })
  }

  for (const [from, indexes] of next) {
    const [a, b] = [stations[from], stations[nextDoor(from)]]
    indexes.forEach((index, i) => {
      const y = (i - (indexes.length - 1) / 2) * pitch
      add(index, `next ${from} ${index}`, [{ x: a.x, y }, { x: b.x, y }])
    })
    signs.push({
      x: (a.x + ringOf(a) + b.x - ringOf(b) - 10) / 2, y: 0,
      symbols: indexes.map(i => cut(i, b.x - ringOf(b) - a.x - ringOf(a) - 34)), routes: indexes,
    })
  }

  const loop = (state: number, index: number, i: number) => {
    const s = stations[state]
    const ring = ringOf(s)
    const radius = ROW.loop + i * pitch
    const dx = Math.min(radius - 3, r - 5)
    const foot = -Math.sqrt(ring * ring - dx * dx)
    const centre = foot - Math.sqrt(radius * radius - dx * dx)
    // The arrowhead is straight and the loop isn't, so it points along the chord under it.
    const end = Math.atan2(foot - centre, dx)
    const back = end - 13 / radius
    const t = machine.transitions[index]
    routes.push({
      index, from: t.from, to: t.to, symbol: t.symbol, track: `loop ${state} ${index}`,
      d: `M${round(s.x - dx)} ${round(foot + 5)}A${radius} ${radius} 0 1 1 ${round(s.x + dx)} ${round(foot)}`,
      arrow: {
        x: round(s.x + dx), y: round(foot),
        angle: round((Math.atan2(foot - (centre + radius * Math.sin(back)), dx - radius * Math.cos(back)) * 180) / Math.PI),
      },
    })
    return centre - radius
  }

  for (const [state, indexes] of loops) {
    const tops = indexes.map((index, i) => loop(state, index, i))
    const toNeighbour = Math.min(...stations.filter(s => there.has(s.id) && s !== stations[state]).map(s => Math.abs(s.x - stations[state].x)))
    signs.push({
      x: stations[state].x, y: round((tops[0] + tops[tops.length - 1]) / 2),
      symbols: indexes.map(i => cut(i, toNeighbour - 14)), routes: indexes,
    })
  }

  // Everything into the dead state joins one line over the top.
  if (intoDead.size > 0) {
    const end = order.length - 1
    for (const [from, indexes] of intoDead) {
      const symbols = indexes.map(i => machine.transitions[i].symbol)
      if (from === end) {
        const top = Math.min(...indexes.map(index => loop(from, index, 0)))
        signs.push({ x: stations[end].x, y: round(top), symbols, routes: indexes, small: true })
      } else if (from === end - 1) {
        const [a, b] = [stations[from], stations[end]]
        indexes.forEach(index => add(index, 'dead', [{ x: a.x, y: 0 }, { x: b.x, y: 0 }]))
        signs.push({ x: (a.x + ringOf(a) + b.x - r - 8) / 2, y: 0, symbols, routes: indexes, small: true })
      } else {
        extent.above = above
        const beside = corners.get(cornerKey(from, -1, 'out'))?.length ?? 0
        const leave = stations[from].x - (beside > 0 ? (((beside + 1) / 2) * pitch) / DIAGONAL : 0)
        const points = hop({ x: leave, y: 0 }, { x: stations[end].x, y: 0 }, -above)
        indexes.forEach(index => add(index, 'dead', points))
        signs.push({ x: round(points[1].x - 20), y: round(points[1].y + 20), symbols, routes: indexes, small: true })
      }
    }
  }

  for (const [key, track] of tracks) {
    const { side } = track
    const heading = side === 1 ? -1 : 1
    const near = side === 1 ? Math.min(...track.sources) : Math.max(...track.sources)
    let middle = 0
    let room = 0
    track.symbols.forEach(({ routes: members }, line) => {
      const depth = track.offset + line * pitch
      // Leaving, deeper means further back; arriving, deeper means further on.
      const enter = { x: stations[track.to].x + heading * fan(cornerKey(track.to, side, 'in'), track, line), y: 0 }
      for (const member of members) {
        const leave = { x: stations[member.from].x - heading * fan(cornerKey(member.from, side, 'out'), track, line), y: 0 }
        const points = hop(leave, enter, side * depth)
        add(member.index, `${key} ${line}`, points)
        if (member.from === near) {
          middle = (points[1].x + points[2].x) / 2
          room = Math.abs(enter.x - leave.x) - 60
        }
      }
    })
    signs.push({
      x: round(middle), y: side * (track.offset + ((track.symbols.length - 1) * pitch) / 2),
      symbols: track.symbols.map(s => cut(s.routes[0].index, room)),
      routes: track.symbols.flatMap(s => s.routes.map(m => m.index)),
    })
  }

  const loopTop = Math.max(0, ...signs.map(sign => -sign.y + 14))
  const top = Math.max(extent.above + (extent.above > r ? 16 : 0), loopTop, r + RING) + 6
  const bottom = extent.below + (extent.below > r ? 16 : RING) + 6
  const first = stations[0]
  const entry = first ? { from: { x: first.x - ringOf(first) - 44, y: 0 }, to: { x: first.x - ringOf(first), y: 0 } } : null
  const reach = (sign: Sign) => Math.max(...sign.symbols.map(s => regexWidth(s ?? ''))) / 2 + 4
  const left = Math.min((entry?.from.x ?? 0) - 4, ...signs.map(sign => sign.x - reach(sign)))
  const right = Math.max((stations[stations.length - 1]?.x ?? 0) + r + RING + 6, ...signs.map(sign => sign.x + reach(sign)))
  return {
    gap, stations: stations.filter(s => there.has(s.id)), routes, signs, entry,
    box: { x: left, y: -top, width: right - left, height: top + bottom },
  }
}

// The NFA, drawn in the shape of its regex.

interface Piece {
  width: number
  up: number
  down: number
  place: (x: number, y: number) => void
}

export interface Fragment {
  start: string
  accept: string
}

const TREE = { gap: 78, link: 62, r: 15, split: 16, hop: 30, bend: 18 }

export function regexLayout(ast: RegexNode, nfa: Automaton, fragments: ReadonlyMap<RegexNode, Fragment>): MapModel {
  const at = new Map<string, Pt>()
  const lines = new Map<string, Pt[]>()
  const { gap, link, r } = TREE
  const rest = r + 9

  const line = (from: string, to: string, points: Pt[]) => lines.set(`${from} ${to}`, points)
  const level = (from: string, to: string) => line(from, to, [at.get(from)!, at.get(to)!])
  const switchTo = (from: string, to: string, side: 'leave' | 'join') => {
    const [a, b] = [at.get(from)!, at.get(to)!]
    const dy = Math.abs(b.y - a.y)
    const run = Math.min(dy, Math.abs(b.x - a.x) - 8)
    line(from, to, side === 'leave' ? [a, { x: a.x + run, y: b.y }, b] : [a, { x: b.x - run, y: a.y }, b])
  }

  // Straight up or down, so it never lies on top of a union's diagonals.
  const around = (from: string, to: string, y: number) => {
    const [a, b] = [at.get(from)!, at.get(to)!]
    line(from, to, [a, { x: a.x, y }, { x: b.x, y }, b])
  }

  const measure = (node: RegexNode): Piece => {
    const own = fragments.get(node)!
    switch (node.type) {
      case 'concat': {
        const [l, rr] = [measure(node.left), measure(node.right)]
        const [lf, rf] = [fragments.get(node.left)!, fragments.get(node.right)!]
        return {
          width: l.width + link + rr.width, up: Math.max(l.up, rr.up), down: Math.max(l.down, rr.down),
          place: (x, y) => {
            l.place(x, y)
            rr.place(x + l.width + link, y)
            level(lf.accept, rf.start)
          },
        }
      }
      case 'union': {
        const [l, rr] = [measure(node.left), measure(node.right)]
        const [lf, rf] = [fragments.get(node.left)!, fragments.get(node.right)!]
        const inner = Math.max(l.width, rr.width)
        const above = l.down + TREE.split
        const below = rr.up + TREE.split
        return {
          width: inner + 2 * gap, up: above + l.up, down: below + rr.down,
          place: (x, y) => {
            at.set(own.start, { x, y })
            at.set(own.accept, { x: x + inner + 2 * gap, y })
            l.place(x + gap + (inner - l.width) / 2, y - above)
            rr.place(x + gap + (inner - rr.width) / 2, y + below)
            for (const f of [lf, rf]) {
              switchTo(own.start, f.start, 'leave')
              switchTo(f.accept, own.accept, 'join')
            }
          },
        }
      }
      case 'star':
      case 'plus':
      case 'optional': {
        const child = measure(node.child)
        const f = fragments.get(node.child)!
        const back = node.type !== 'optional'
        const skip = node.type !== 'plus'
        return {
          width: child.width + 2 * gap,
          up: child.up + (back ? TREE.hop : 0), down: child.down + (skip ? TREE.hop : 0),
          place: (x, y) => {
            at.set(own.start, { x, y })
            at.set(own.accept, { x: x + child.width + 2 * gap, y })
            child.place(x + gap, y)
            level(own.start, f.start)
            level(f.accept, own.accept)
            if (back) around(f.accept, f.start, y - child.up - TREE.hop + 8)
            if (skip) around(own.start, own.accept, y + child.down + TREE.hop - 8)
          },
        }
      }
      default:
        return {
          width: gap, up: rest, down: rest,
          place: (x, y) => {
            at.set(own.start, { x, y })
            at.set(own.accept, { x: x + gap, y })
            level(own.start, own.accept)
          },
        }
    }
  }

  const whole = measure(ast)
  whole.place(0, 0)

  const accepts = new Set(nfa.acceptStates)
  const stations = nfa.states.map((s): Station => ({
    id: s.id, ...at.get(s.id)!, r, accept: accepts.has(s.id), start: s.id === nfa.startState, dead: false,
  }))
  const byId = new Map(stations.map(s => [s.id, s]))
  const routes: Route[] = []
  const signs: Sign[] = []
  nfa.transitions.forEach((t, index) => {
    const points = lines.get(`${t.from} ${t.to}`)
    if (!points) return
    const target = byId.get(t.to)!
    routes.push({
      index, from: t.from, to: t.to, symbol: t.symbol, track: `${index}`,
      d: roundedPath(points, TREE.bend),
      arrow: arriveAt(points[points.length - 2], points[points.length - 1], target, r + (target.accept ? RING : 0)),
    })
    // On the level part of a loop, on the slope of a split, in the middle of a straight line.
    const i = points.length === 2 ? 0 : points.length === 4 || points[1].y === points[0].y ? 1 : 0
    const nudge = points.length === 2 ? 3 : 0
    signs.push({ x: round((points[i].x + points[i + 1].x) / 2 - nudge), y: round((points[i].y + points[i + 1].y) / 2), symbols: [t.symbol], routes: [index] })
  })
  const first = byId.get(nfa.startState)!
  const entry = { from: { x: first.x - r - 40, y: first.y }, to: { x: first.x - r, y: first.y } }
  return {
    stations, routes, signs, entry,
    box: { x: entry.from.x - 4, y: -whole.up - 10, width: whole.width + r + RING + 6 - entry.from.x + 4, height: whole.up + whole.down + 20 },
  }
}
