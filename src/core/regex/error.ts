// `position` is an offset into the text as typed, so a page can underline the spot.
export class RegexSyntaxError extends Error {
  constructor(message: string, readonly position: number) {
    super(message)
    this.name = 'RegexSyntaxError'
  }
}
