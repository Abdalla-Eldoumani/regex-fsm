import { expect, test } from 'vitest'
import { shoot } from '@/eliminate/maps'
import { READY } from '@/eliminate/ready'
import { takeOut } from '@/eliminate/takeOut'
import { PLATE, regexWidth } from '@/map/regexSign'
import { formatRegex } from '@/notation/format'

const orders = (rest: string[]): string[][] => (rest.length === 0 ? [[]] : rest.flatMap(id => orders(rest.filter(other => other !== id)).map(more => [id, ...more])))

// Every round of every order for the machines the page offers.
const maps = READY.flatMap(({ machine }) => {
  const row = machine.states.map(s => s.id)
  return orders(row).map(order => shoot(takeOut(machine, order), row, regex => formatRegex(regex, 'course').replace(/ /g, '')).map(shot => shot.model))
})

test('a state keeps its place when another one is taken out', () => {
  for (const rounds of maps) {
    const places = new Map(rounds[0].stations.map(s => [s.id, s.x]))
    for (const { stations } of rounds) for (const { id, x } of stations) expect(x).toBe(places.get(id))
  }
})

test('no label is printed over a state or over another label', () => {
  const apart = (a: number[], b: number[]) => a[1] <= b[0] || b[1] <= a[0] || a[3] <= b[2] || b[3] <= a[2]
  const box = (x: number, y: number, width: number, height: number) => [x - width / 2, x + width / 2, y - height / 2, y + height / 2]
  for (const { stations, signs } of maps.flat()) {
    const labels = signs.map(({ x, y, symbols: [text] }) => box(x, y, text && text.length > 1 ? regexWidth(text) : PLATE, PLATE))
    const others = stations.map(s => box(s.x, s.y, 2 * s.r, 2 * s.r))
    labels.forEach((label, i) => [...others, ...labels.slice(i + 1)].forEach(other => expect(apart(label, other)).toBe(true)))
  }
})
