import { useState, type JSX, type RefObject } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Automaton } from '@/core/automata/types'
import { buildShareHash, type ShareState } from '@/share/shareCodec'
import { deleteSaved, listSaved, loadSaved, saveCurrent } from '@/share/savedLibrary'
import { automatonToCSV } from '@/visualization/automatonToCSV'
import { automatonToMarkdown } from '@/visualization/automatonToMarkdown'
import { automatonToTikZ } from '@/visualization/automatonToTikZ'
import { download, mapFile, mapPicture, named } from './files'
import './keep.css'

interface Props {
  // What a link or a saved entry holds.
  state: ShareState
  // Where a link opens.
  path?: string
  name: string
  machine: Automaton
  names: ReadonlyMap<string, string>
  // Holds the map to save as a picture.
  map: RefObject<HTMLElement | null>
  onOpen: (state: ShareState) => void
}

// Links, saved machines and files.
export function Keep({ state, path = '/', name, machine, names, map, onOpen }: Props): JSX.Element {
  const [said, say] = useState('')
  const [saved, setSaved] = useState(listSaved)
  const navigate = useNavigate()

  const copyLink = async () => {
    const link = `${location.origin}${path}${buildShareHash(state)}`
    try {
      await navigator.clipboard.writeText(link)
      say('Link copied.')
    } catch {
      say(link)
    }
  }
  const save = () => {
    const result = saveCurrent(name, state)
    say(result.ok ? 'Saved in this browser.' : 'This browser has no room left to save it.')
    setSaved(listSaved())
  }
  const file = async (kind: 'svg' | 'png' | 'tex' | 'md' | 'csv') => {
    const base = name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'machine'
    const shown = named(machine, names)
    if (kind === 'tex') return download(`${base}.tex`, automatonToTikZ(shown))
    if (kind === 'md') return download(`${base}.md`, automatonToMarkdown(shown))
    if (kind === 'csv') return download(`${base}.csv`, automatonToCSV(shown), 'text/csv;charset=utf-8')
    const maps = map.current?.querySelectorAll<SVGSVGElement>('.map svg')
    const last = maps?.[maps.length - 1]
    if (!last) return say('There’s no map to save yet.')
    if (kind === 'svg') return download(`${base}.svg`, (await mapFile(last)).text, 'image/svg+xml')
    download(`${base}.png`, await mapPicture(last))
  }

  return (
    <section className="keep">
      <h2>Keep it</h2>
      <div className="row">
        <button type="button" className="button" onClick={copyLink}>Copy a link</button>
        <button type="button" className="button" onClick={save}>Save in this browser</button>
      </div>
      <p className="keep-files">
        Download it as{' '}
        {([['svg', 'SVG'], ['png', 'PNG'], ['tex', 'TikZ'], ['md', 'Markdown'], ['csv', 'CSV']] as const).map(([kind, label]) => (
          <button key={kind} type="button" onClick={() => file(kind)}>{label}</button>
        ))}
      </p>
      <p role="status" className="keep-said">{said}</p>
      {saved.length > 0 && (
        <ul>
          {saved.map(entry => (
            <li key={entry.id}>
              <button
                type="button"
                onClick={() => {
                  const held = loadSaved(entry.id)
                  if (!held) say('That one can’t be read any more.')
                  else if (held.kind === state.kind) onOpen(held)
                  // Every page shows the same list, so an entry can belong to another page.
                  else navigate(`${held.kind === 'regex' ? '/' : '/editor'}${buildShareHash(held)}`)
                }}
              >
                {entry.name}
              </button>
              <button type="button" className="keep-remove" aria-label={`Remove ${entry.name}`} onClick={() => { deleteSaved(entry.id); setSaved(listSaved()) }}>Remove</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
