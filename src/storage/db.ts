// Documents and pages live in IndexedDB: unlike localStorage it stores Blobs natively and
// has room for hundreds of megabytes of scans. Nothing leaves the device.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import { createId } from '../lib/download'
import type { RenderParams } from '../types'

export interface DocumentRecord {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  /** Page order. */
  pageIds: string[]
}

export interface PageContent {
  params: RenderParams
  /** Normalized source photo, kept so the crop and filter can be changed later. */
  source: Blob
  sourceWidth: number
  sourceHeight: number
  /** The scanned page (JPEG). */
  image: Blob
  width: number
  height: number
  thumb: Blob
}

export interface PageRecord extends PageContent {
  id: string
  docId: string
  createdAt: number
  updatedAt: number
}

export interface DocumentSummary extends DocumentRecord {
  cover?: PageRecord
  pageCount: number
  bytes: number
}

interface Schema extends DBSchema {
  documents: { key: string; value: DocumentRecord }
  pages: { key: string; value: PageRecord; indexes: { byDoc: string } }
}

let connection: Promise<IDBPDatabase<Schema>> | undefined

const database = () =>
  (connection ??= openDB<Schema>('docscan-app', 1, {
    upgrade(db) {
      db.createObjectStore('documents', { keyPath: 'id' })
      db.createObjectStore('pages', { keyPath: 'id' }).createIndex('byDoc', 'docId')
    },
  }))

// ---- Change notifications (this tab and other tabs) ------------------------------------------

const listeners = new Set<() => void>()
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('docscan-app:db')
channel?.addEventListener('message', () => listeners.forEach((listener) => listener()))

function changed() {
  listeners.forEach((listener) => listener())
  channel?.postMessage('changed')
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// ---- Queries ---------------------------------------------------------------------------------

const pageBytes = (page: PageRecord) => page.image.size + page.source.size + page.thumb.size

export async function listDocuments(): Promise<DocumentSummary[]> {
  const tx = (await database()).transaction(['documents', 'pages'])
  const [documents, pages] = await Promise.all([tx.objectStore('documents').getAll(), tx.objectStore('pages').getAll()])
  const pagesById = new Map(pages.map((page) => [page.id, page]))
  const bytesByDoc = new Map<string, number>()
  for (const page of pages) bytesByDoc.set(page.docId, (bytesByDoc.get(page.docId) ?? 0) + pageBytes(page))

  return documents.map((doc) => ({
    ...doc,
    cover: pagesById.get(doc.pageIds[0]),
    pageCount: doc.pageIds.length,
    bytes: bytesByDoc.get(doc.id) ?? 0,
  }))
}

export async function getDocument(id: string): Promise<{ doc: DocumentRecord; pages: PageRecord[] } | null> {
  const tx = (await database()).transaction(['documents', 'pages'])
  const [doc, pages] = await Promise.all([
    tx.objectStore('documents').get(id),
    tx.objectStore('pages').index('byDoc').getAll(id),
  ])
  if (!doc) return null
  const byId = new Map(pages.map((page) => [page.id, page]))
  return { doc, pages: doc.pageIds.flatMap((pageId) => byId.get(pageId) ?? []) }
}

export async function getPage(id: string): Promise<PageRecord | undefined> {
  return (await database()).get('pages', id)
}

// ---- Mutations -------------------------------------------------------------------------------

function newPages(docId: string, contents: PageContent[]): PageRecord[] {
  const now = Date.now()
  return contents.map((content) => ({ ...content, id: createId(), docId, createdAt: now, updatedAt: now }))
}

export async function createDocument(name: string, contents: PageContent[]): Promise<string> {
  const id = createId()
  const now = Date.now()
  const pages = newPages(id, contents)
  const tx = (await database()).transaction(['documents', 'pages'], 'readwrite')
  await Promise.all([
    tx.objectStore('documents').add({ id, name, createdAt: now, updatedAt: now, pageIds: pages.map((p) => p.id) }),
    ...pages.map((page) => tx.objectStore('pages').add(page)),
    tx.done,
  ])
  changed()
  return id
}

export async function appendPages(docId: string, contents: PageContent[]) {
  const pages = newPages(docId, contents)
  const tx = (await database()).transaction(['documents', 'pages'], 'readwrite')
  const doc = await tx.objectStore('documents').get(docId)
  if (!doc) throw new Error('Tài liệu không còn tồn tại')
  await Promise.all([
    tx.objectStore('documents').put({ ...doc, updatedAt: Date.now(), pageIds: [...doc.pageIds, ...pages.map((p) => p.id)] }),
    ...pages.map((page) => tx.objectStore('pages').add(page)),
    tx.done,
  ])
  changed()
}

export async function updatePage(pageId: string, content: PageContent) {
  const tx = (await database()).transaction(['documents', 'pages'], 'readwrite')
  const page = await tx.objectStore('pages').get(pageId)
  if (!page) throw new Error('Trang không còn tồn tại')
  const doc = await tx.objectStore('documents').get(page.docId)
  const now = Date.now()
  await Promise.all([
    tx.objectStore('pages').put({ ...page, ...content, updatedAt: now }),
    doc && tx.objectStore('documents').put({ ...doc, updatedAt: now }),
    tx.done,
  ])
  changed()
}

/** Deletes a page; an emptied document is deleted as well. Returns true in that case. */
export async function deletePage(pageId: string): Promise<boolean> {
  const tx = (await database()).transaction(['documents', 'pages'], 'readwrite')
  const page = await tx.objectStore('pages').get(pageId)
  if (!page) return false
  const doc = await tx.objectStore('documents').get(page.docId)
  const pageIds = doc?.pageIds.filter((id) => id !== pageId) ?? []
  await Promise.all([
    tx.objectStore('pages').delete(pageId),
    doc &&
      (pageIds.length
        ? tx.objectStore('documents').put({ ...doc, pageIds, updatedAt: Date.now() })
        : tx.objectStore('documents').delete(doc.id)),
    tx.done,
  ])
  changed()
  return pageIds.length === 0
}

export async function reorderPages(docId: string, pageIds: string[]) {
  const db = await database()
  const doc = await db.get('documents', docId)
  if (!doc) return
  await db.put('documents', { ...doc, pageIds, updatedAt: Date.now() })
  changed()
}

export async function renameDocument(docId: string, name: string) {
  const db = await database()
  const doc = await db.get('documents', docId)
  if (!doc) return
  await db.put('documents', { ...doc, name, updatedAt: Date.now() })
  changed()
}

export async function deleteDocument(docId: string) {
  const tx = (await database()).transaction(['documents', 'pages'], 'readwrite')
  const pageIds = await tx.objectStore('pages').index('byDoc').getAllKeys(docId)
  await Promise.all([
    tx.objectStore('documents').delete(docId),
    ...pageIds.map((id) => tx.objectStore('pages').delete(id)),
    tx.done,
  ])
  changed()
}

export async function clearAll() {
  const tx = (await database()).transaction(['documents', 'pages'], 'readwrite')
  await Promise.all([tx.objectStore('documents').clear(), tx.objectStore('pages').clear(), tx.done])
  changed()
}
