import { lazy, Suspense, useEffect } from 'react'
import { BusyOverlay } from './components/BusyOverlay'
import { SettingsDrawer } from './components/SettingsDrawer'
import { LibraryPage } from './features/library/LibraryPage'
import { parseRoute, useHash } from './state/router'

const loadCamera = () => import('./features/camera/CameraPage')
const loadEditor = () => import('./features/editor/EditorPage')
const loadDocument = () => import('./features/document/DocumentPage')

const CameraPage = lazy(() => loadCamera().then((module) => ({ default: module.CameraPage })))
const EditorPage = lazy(() => loadEditor().then((module) => ({ default: module.EditorPage })))
const DocumentPage = lazy(() => loadDocument().then((module) => ({ default: module.DocumentPage })))

export default function App() {
  const route = parseRoute(useHash())

  // Fetch the other screens once the first one is idle, so navigating never waits.
  useEffect(() => {
    const prefetch = () => void Promise.all([loadCamera(), loadEditor(), loadDocument()])
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(prefetch, { timeout: 3000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = window.setTimeout(prefetch, 1500)
    return () => window.clearTimeout(id)
  }, [])

  return (
    <>
      <Suspense fallback={null}>
        {route.name === 'library' && <LibraryPage />}
        {route.name === 'document' && <DocumentPage key={route.id} id={route.id} />}
        {route.name === 'camera' && <CameraPage returnToEditor={route.returnToEditor} />}
        {route.name === 'editor' && <EditorPage />}
      </Suspense>
      <SettingsDrawer />
      <BusyOverlay />
    </>
  )
}
