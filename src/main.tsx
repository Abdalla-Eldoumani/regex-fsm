import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource/hammersmith-one'
import '@fontsource-variable/cabin'
import './ui/tokens.css'
import './ui/page.css'
import App from './App'
import { NotationProvider } from './notation/NotationContext'
import { Broken } from './ui/Broken'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Broken>
      <BrowserRouter>
        <NotationProvider>
          <App />
        </NotationProvider>
      </BrowserRouter>
    </Broken>
  </StrictMode>
)
