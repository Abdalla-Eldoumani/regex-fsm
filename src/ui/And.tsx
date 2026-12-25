import { Fragment, type JSX, type ReactNode } from 'react'

// "A, B and C"
export function And({ items, word = 'and' }: { items: readonly ReactNode[]; word?: string }): JSX.Element {
  return <>{items.map((item, i) => <Fragment key={i}>{i === 0 ? '' : i === items.length - 1 ? ` ${word} ` : ', '}{item}</Fragment>)}</>
}

const MOST = 12

// "{0, 2, 5}", in the order people count.
export function StateSet({ names }: { names: readonly string[] }): JSX.Element {
  const inOrder = [...names].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  const more = inOrder.length - MOST
  return <span className="set">{'{'}{inOrder.slice(0, more > 1 ? MOST : undefined).join(', ')}{more > 1 && ` and ${more} more`}{'}'}</span>
}
