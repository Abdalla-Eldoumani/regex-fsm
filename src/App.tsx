import { lazy, type JSX } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import BuildPage from '@/build/BuildPage'
import { Shell } from '@/ui/Shell'

const DrawPage = lazy(() => import('@/draw/DrawPage'))
const PracticePage = lazy(() => import('@/practice/PracticePage'))
const AllThree = lazy(() => import('@/all/AllThree'))
const BackToRegex = lazy(() => import('@/eliminate/BackToRegex'))
const Combine = lazy(() => import('@/combine/Combine'))
const Pumping = lazy(() => import('@/pumping/Pumping'))
const NotFound = lazy(() => import('@/pages/NotFound'))

export default function App(): JSX.Element {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<BuildPage />} />
        <Route path="editor" element={<DrawPage />} />
        <Route path="challenges" element={<PracticePage />} />
        <Route path="multi" element={<AllThree />} />
        <Route path="closure" element={<Combine />} />
        <Route path="n2r" element={<BackToRegex />} />
        <Route path="pumping" element={<Pumping />} />
        {/* The run used to be a page of its own, and there are links to it. */}
        <Route path="simulate" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
