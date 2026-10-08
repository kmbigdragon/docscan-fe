import { useSyncExternalStore } from 'react'

// Hash routing: works on any static host and keeps the browser's back button meaningful on
// mobile (back from the editor returns to the library instead of leaving the app).

export type Route =
  | { name: 'library' }
  | { name: 'document'; id: string }
  | { name: 'camera'; returnToEditor: boolean }
  | { name: 'editor' }

export function parseRoute(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#/, '').split('?')
  const parts = path.split('/').filter(Boolean)
  if (parts[0] === 'doc' && parts[1]) return { name: 'document', id: decodeURIComponent(parts[1]) }
  if (parts[0] === 'camera') return { name: 'camera', returnToEditor: new URLSearchParams(query).get('return') === 'edit' }
  if (parts[0] === 'edit') return { name: 'editor' }
  return { name: 'library' }
}

const NAVIGATE_EVENT = 'app:navigate'

/** Position of the current entry among the entries this app pushed (stored in history.state). */
const historyIndex = (): number => (window.history.state as { index?: number } | null)?.index ?? 0

function subscribe(onChange: () => void) {
  const events = ['popstate', 'hashchange', NAVIGATE_EVENT]
  events.forEach((name) => window.addEventListener(name, onChange))
  return () => events.forEach((name) => window.removeEventListener(name, onChange))
}

export function useHash(): string {
  return useSyncExternalStore(subscribe, () => window.location.hash)
}

export function navigate(path: string, options: { replace?: boolean } = {}) {
  const hash = `#${path}`
  if (window.location.hash === hash) return
  if (options.replace) window.history.replaceState({ index: historyIndex() }, '', hash)
  else window.history.pushState({ index: historyIndex() + 1 }, '', hash)
  window.dispatchEvent(new Event(NAVIGATE_EVENT))
}

/** Goes back when the previous entry belongs to the app, otherwise replaces with `fallback`. */
export function goBack(fallback: string) {
  if (historyIndex() > 0) window.history.back()
  else navigate(fallback, { replace: true })
}

export const documentPath = (id: string) => `/doc/${encodeURIComponent(id)}`
