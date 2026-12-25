import { createContext, useEffect, useState, type JSX, type ReactNode } from 'react'
import type { NotationMode } from './glyphs'

export interface NotationContextValue {
  mode: NotationMode
  setMode: (mode: NotationMode) => void
}

// eslint-disable-next-line react-refresh/only-export-components
export const NotationContext = createContext<NotationContextValue | undefined>(undefined)

const STORAGE_KEY = 'regex-fsm:notation-mode'

function storedMode(): NotationMode {
  try {
    if (localStorage.getItem(STORAGE_KEY) === 'textbook') return 'textbook'
  } catch {
    // A browser can refuse storage. The course's notation is fine then.
  }
  return 'course'
}

export function NotationProvider({ children }: { children: ReactNode }): JSX.Element {
  const [mode, setMode] = useState(storedMode)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, mode)
    } catch {
      // Then it's forgotten when the page closes.
    }
  }, [mode])

  return <NotationContext.Provider value={{ mode, setMode }}>{children}</NotationContext.Provider>
}
