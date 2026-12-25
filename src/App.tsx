import { lazy, type JSX } from 'react'
import { Route, Routes } from 'react-router-dom'
import BuildPage from '@/build/BuildPage'
import { Shell } from '@/ui/Shell'

const DrawPage = lazy(() => import('@/draw/DrawPage'))
const PracticePage = lazy(() => import('@/practice/PracticePage'))
const NotFound = lazy(() => import('@/pages/NotFound'))

export default function App(): JSX.Element {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<BuildPage />} />
        <Route path="editor" element={<DrawPage />} />
        <Route path="challenges" element={<PracticePage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
