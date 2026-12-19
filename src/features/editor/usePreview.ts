import { useEffect, useEffectEvent, useState } from 'react'
import { isValidQuad, keepUnmovedSides } from '../../lib/geometry'
import { scanner } from '../../scanner/client'
import { updateDraft, useSession, type Draft } from '../../state/session'
import type { EnhanceMode } from '../../types'

interface Rendered<T> {
  value: T | null
  /** True while the shown value is stale (or missing) for the current parameters. */
  loading: boolean
  error: string | null
}

/**
 * Asks the worker for a result whenever `key` changes and keeps showing the previous result
 * meanwhile. Responses for outdated keys are dropped.
 */
function useWorkerResult<T>(key: string | null, request: () => Promise<T>): Rendered<T> {
  const [state, setState] = useState<{ key: string; value: T | null; error: string | null } | null>(null)
  // `key` encodes every input of `request`.
  const send = useEffectEvent(request)

  useEffect(() => {
    if (!key) return
    let current = true
    send().then(
      (value) => current && setState({ key, value, error: null }),
      (error: Error) => current && setState((previous) => ({ key, value: previous?.value ?? null, error: error.message })),
    )
    return () => {
      current = false
    }
  }, [key])

  return {
    value: state?.value ?? null,
    loading: !!key && state?.key !== key,
    error: state?.key === key ? state.error : null,
  }
}

/** The scanned page as it will be saved, rendered at preview size. */
export function useScanPreview(draft: Draft) {
  const { params } = draft
  const key = isValidQuad(params.corners) ? `${draft.id}|${JSON.stringify(params)}` : null
  return useWorkerResult(key, async () => {
    const result = await scanner.render({ key: draft.id, source: draft.source, params, quality: 'preview', jpegQuality: 0.85 })
    return result.image
  })
}

/**
 * Traces the page border again after the user moved the corners, so the crop shows the curve that
 * will be flattened. Until then (or if it fails) rendering traces it itself.
 */
export function useOutline(draft: Draft) {
  const { corners, dewarp = 'off', outline } = draft.params
  const needed = outline === undefined && dewarp !== 'off' && isValidQuad(corners)
  const trace = useEffectEvent(async () => {
    const traced = await scanner.trace({ key: draft.id, source: draft.source, corners })
    const current = useSession.getState().drafts.find((item) => item.id === draft.id)
    // `corners` changes identity whenever they are edited: ignore a border traced for older ones.
    if (current?.params.corners !== corners) return
    const outline = traced && keepUnmovedSides(traced, corners, current.previousBorder)
    updateDraft(draft.id, { params: { corners, outline } })
  })
  useEffect(() => {
    if (needed) trace().catch((error: unknown) => console.warn('Could not trace the page border:', error))
  }, [needed, corners])
}

/** Small renders of the page with each filter, for the filter picker. */
export function useFilterVariants(draft: Draft) {
  const { params } = draft
  // The filter does not matter here: picking one must not render all of them again.
  const key = isValidQuad(params.corners) ? `${draft.id}|${JSON.stringify({ ...params, filter: null })}` : null
  return useWorkerResult<Record<EnhanceMode, Blob>>(key, () =>
    scanner.variants({ key: draft.id, source: draft.source, params, side: 220 }),
  )
}
