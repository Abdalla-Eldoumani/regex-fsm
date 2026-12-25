import { screen } from '@testing-library/react'

// The sentence with this in it, as a screen reader hears it. Every line sign has its
// letter twice, once for the ear and once for the eye.
export function says(text: string): HTMLElement {
  return screen.getByText((_, node) => {
    if (node?.tagName !== 'P' && node?.tagName !== 'H2') return false
    const heard = node.cloneNode(true) as Element
    heard.querySelectorAll('[aria-hidden="true"]').forEach(e => e.remove())
    return heard.textContent!.includes(text)
  })
}
