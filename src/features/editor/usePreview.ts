import { useEffect, useEffectEvent, useState } from 'react'
import { isValidQuad } from '../../lib/geometry'
import { scanner } from '../../scanner/client'
import type { Draft } from '../../state/session'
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

/** Small renders of the page with each filter, for the filter picker. */
export function useFilterVariants(draft: Draft) {
  const { corners, aspect, rotation } = draft.params
  const key = isValidQuad(corners) ? `${draft.id}|${JSON.stringify({ corners, aspect, rotation })}` : null
  return useWorkerResult<Record<EnhanceMode, Blob>>(key, () =>
    scanner.variants({ key: draft.id, source: draft.source, corners, aspect, rotation, side: 220 }),
  )
}
