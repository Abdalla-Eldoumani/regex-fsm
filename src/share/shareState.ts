import type { RegexShareDoc, ShareState } from './shareCodec'
import { SHARE_VERSION } from './shareCodec'

export type ConstructionMethod = 'thompson' | 'asu' | 'brzozowski'

/** What the page holds. Its alphabet is one string, and empty means it comes from the text. */
export interface AppShareFields {
  regex: string
  alphabet: string
  testString: string
  constructionMethod: ConstructionMethod
  shouldMinimize: boolean
  useLetterNames: boolean
}

export function toShareState(fields: AppShareFields): RegexShareDoc {
  return {
    v: SHARE_VERSION,
    kind: 'regex',
    src: fields.regex,
    alphabet: fields.alphabet.split(''),
    options: {
      constructionMethod: fields.constructionMethod,
      shouldMinimize: fields.shouldMinimize,
      useLetterNames: fields.useLetterNames,
      testString: fields.testString,
    },
  }
}

/** Null for a machine that was drawn, because there's no text to put back. */
export function applyShareState(state: ShareState): AppShareFields | null {
  if (state.kind !== 'regex') return null
  return {
    regex: state.src,
    alphabet: state.alphabet.join(''),
    testString: state.options.testString,
    constructionMethod: state.options.constructionMethod,
    shouldMinimize: state.options.shouldMinimize,
    useLetterNames: state.options.useLetterNames,
  }
}
