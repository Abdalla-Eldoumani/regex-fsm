import { Component, type ReactNode } from 'react'

// Catches what a page didn't, so a bug shows a sentence instead of a blank screen.
export class Broken extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }

  static getDerivedStateFromError() {
    return { broken: true }
  }

  render() {
    if (!this.state.broken) return this.props.children
    return (
      <main className="page">
        <h1>Something broke</h1>
        <p>That’s a bug in this page. <a href="/">Start again</a>, or <a href="https://github.com/Abdalla-Eldoumani/regex-fsm/issues">tell us what you typed</a>.</p>
      </main>
    )
  }
}
