import { create } from 'zustand'
import type { Detection, RenderParams } from '../types'

/** A photo waiting to be saved as a page: captured, imported, or an existing page being edited. */
export interface Draft {
  /** Also the worker's cache key for the decoded source. */
  id: string
  source: Blob
  sourceUrl: string
  thumbUrl: string
  width: number
  height: number
  /** Automatic detection result; null for a stored page until detection is requested again. */
  detection: Detection | null
  params: RenderParams
}

export type SessionTarget =
  | { kind: 'new' }
  | { kind: 'append'; docId: string }
  | { kind: 'replace'; docId: string; pageId: string }

export interface BusyState {
  label: string
  done: number
  total: number
}

interface SessionState {
  drafts: Draft[]
  activeId: string | null
  target: SessionTarget
  /** Shown as a blocking progress overlay. */
  busy: BusyState | null
}

/** The scan in progress (photos not saved yet). Kept in memory only. */
export const useSession = create<SessionState>(() => ({
  drafts: [],
  activeId: null,
  target: { kind: 'new' },
  busy: null,
}))

const revoke = (draft: Draft) => {
  URL.revokeObjectURL(draft.sourceUrl)
  URL.revokeObjectURL(draft.thumbUrl)
}

export function startSession(target: SessionTarget) {
  const { drafts } = useSession.getState()
  drafts.forEach(revoke)
  useSession.setState({ drafts: [], activeId: null, target })
}

export function addDraft(draft: Draft) {
  useSession.setState(({ drafts, activeId }) => ({ drafts: [...drafts, draft], activeId: activeId ?? draft.id }))
}

export function updateDraft(id: string, patch: Partial<Omit<Draft, 'params'>> & { params?: Partial<RenderParams> }) {
  useSession.setState(({ drafts }) => ({
    drafts: drafts.map((draft) =>
      draft.id === id ? { ...draft, ...patch, params: { ...draft.params, ...patch.params } } : draft,
    ),
  }))
}

export function removeDrafts(ids: string[]) {
  useSession.setState(({ drafts, activeId }) => {
    drafts.filter((draft) => ids.includes(draft.id)).forEach(revoke)
    const remaining = drafts.filter((draft) => !ids.includes(draft.id))
    const index = drafts.findIndex((draft) => draft.id === activeId)
    const nextActive =
      activeId && !ids.includes(activeId)
        ? activeId
        : (remaining[Math.min(Math.max(index, 0), remaining.length - 1)]?.id ?? null)
    return { drafts: remaining, activeId: nextActive }
  })
}

export const setActiveDraft = (id: string) => useSession.setState({ activeId: id })

export const clearSession = () => startSession({ kind: 'new' })

export const setBusy = (busy: BusyState | null) => useSession.setState({ busy })
