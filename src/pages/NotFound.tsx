import type { JSX } from 'react'
import { Link } from 'react-router-dom'

export default function NotFound(): JSX.Element {
  return (
    <main className="page">
      <h1>There’s no page here</h1>
      <p>The address might have a typo in it. <Link to="/">Go to the start.</Link></p>
    </main>
  )
}
