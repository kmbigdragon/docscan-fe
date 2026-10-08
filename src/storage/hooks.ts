import { useEffect, useEffectEvent, useState } from 'react'
import { getDocument, listDocuments, subscribe, type PageRecord } from './db'

/** Runs `query` now and again whenever the database changes (in this tab or another one). */
function useLiveQuery<T>(query: () => Promise<T>, key: string): T | undefined {
  const [result, setResult] = useState<{ key: string; value: T }>()
  // `key` identifies the query; the function itself is recreated on every render.
  const runQuery = useEffectEvent(query)

  useEffect(() => {
    let active = true
    const run = () => {
      runQuery().then(
        (value) => active && setResult({ key, value }),
        (error: unknown) => console.error(error),
      )
    }
    run()
    const unsubscribe = subscribe(run)
    return () => {
      active = false
      unsubscribe()
    }
  }, [key])

  return result?.key === key ? result.value : undefined
}

/** `undefined` while loading. */
export const useDocuments = () => useLiveQuery(listDocuments, 'documents')

/** `undefined` while loading, `null` when the document does not exist. */
export const useDocument = (id: string) => useLiveQuery(() => getDocument(id), `document:${id}`)

// ---- Object URLs for stored Blobs ------------------------------------------------------------

const urls = new Map<string, { version: number; url: string }>()

/**
 * A stable object URL for a page's image or thumbnail. Each query returns new Blob objects for
 * the same bytes, so URLs are keyed by page id and `updatedAt` instead of by Blob identity.
 */
export function pageUrl(page: PageRecord, kind: 'thumb' | 'image'): string {
  const key = `${page.id}:${kind}`
  const cached = urls.get(key)
  if (cached?.version === page.updatedAt) return cached.url
  if (cached) URL.revokeObjectURL(cached.url)
  const url = URL.createObjectURL(page[kind])
  urls.set(key, { version: page.updatedAt, url })
  return url
}

/**
 * Object URL for a transient Blob, revoked when the Blob changes or the component unmounts.
 * While a new Blob is being wrapped, the previous URL is returned so an <img> keeps its picture.
 */
export function useObjectUrl(blob: Blob | null | undefined): string | undefined {
  const [url, setUrl] = useState<string>()

  useEffect(() => {
    if (!blob) return
    const next = URL.createObjectURL(blob)
    // Object URLs are an external resource: created and revoked with the effect, so StrictMode's
    // double mount cannot revoke a URL that is still displayed (as useMemo + cleanup would).
    // oxlint-disable-next-line react/set-state-in-effect
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])

  return blob ? url : undefined
}
