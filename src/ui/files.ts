import cabin from '@fontsource-variable/cabin/files/cabin-latin-wght-normal.woff2?url'
import type { Automaton } from '@/core/automata/types'

export function download(name: string, content: Blob | string, type = 'text/plain;charset=utf-8'): void {
  const url = URL.createObjectURL(typeof content === 'string' ? new Blob([content], { type }) : content)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

// The machine with the names the page shows, so a file matches the map.
export function named<M extends Automaton>(machine: M, names: ReadonlyMap<string, string>): M {
  const name = (id: string) => names.get(id) ?? id
  return {
    ...machine,
    states: machine.states.map(s => ({ id: name(s.id) })),
    transitions: machine.transitions.map(t => ({ ...t, from: name(t.from), to: name(t.to) })),
    startState: name(machine.startState),
    acceptStates: machine.acceptStates.map(name),
  }
}

const COPIED = [
  'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'opacity',
  'font-family', 'font-size', 'font-weight', 'text-anchor',
]

async function fontData(): Promise<string> {
  const bytes = new Uint8Array(await (await fetch(cabin)).arrayBuffer())
  let text = ''
  for (const byte of bytes) text += String.fromCharCode(byte)
  return btoa(text)
}

// The page's stylesheet doesn't travel with a file, so every shape gets its styles
// written onto it, and the font goes inside.
export async function mapFile(svg: SVGSVGElement): Promise<{ text: string; width: number; height: number }> {
  const copy = svg.cloneNode(true) as SVGSVGElement
  const shapes = [...svg.querySelectorAll<SVGElement>('*')]
  const copies = [...copy.querySelectorAll<SVGElement>('*')]
  shapes.forEach((shape, i) => {
    const style = getComputedStyle(shape)
    const target = copies[i]
    for (const property of COPIED) target.setAttribute(property, style.getPropertyValue(property))
    if (shape.classList.contains('map-line') && shape.hasAttribute('data-walk')) target.setAttribute('stroke-dasharray', '0.5 6')
    if (shape.classList.contains('map-station')) target.setAttribute('transform', style.transform)
    target.removeAttribute('class')
    target.removeAttribute('style')
    target.removeAttribute('pathLength')
  })
  shapes.forEach((shape, i) => shape.classList.contains('map-train') && copies[i].remove())
  const { x, y, width, height } = svg.viewBox.baseVal
  const pad = 16
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  copy.setAttribute('viewBox', `${x - pad} ${y - pad} ${width + 2 * pad} ${height + 2 * pad}`)
  copy.setAttribute('width', `${width + 2 * pad}`)
  copy.setAttribute('height', `${height + 2 * pad}`)
  const style = `@font-face{font-family:'Cabin Variable';font-weight:400 700;src:url(data:font/woff2;base64,${await fontData()})}`
  const open = copy.innerHTML
  copy.innerHTML = `<style>${style}</style><rect x="${x - pad}" y="${y - pad}" width="100%" height="100%" fill="#fff"/>${open}`
  return { text: new XMLSerializer().serializeToString(copy), width: width + 2 * pad, height: height + 2 * pad }
}

export async function mapPicture(svg: SVGSVGElement, scale = 3): Promise<Blob> {
  const { text, width, height } = await mapFile(svg)
  const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = width * scale
    canvas.height = height * scale
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise((resolve, reject) => {
      canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('The browser gave back an empty picture.'))), 'image/png')
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}
