// High-level operations triggered by the UI: import, edit, save and export scans.

import { notifications } from '@mantine/notifications'
import { createId, downloadBlob, shareFile } from '../lib/download'
import { defaultDocumentName, safeFileName } from '../lib/format'
import { buildPdf } from '../lib/pdf'
import { buildZip } from '../lib/zip'
import { scanner } from '../scanner/client'
import {
  appendPages,
  createDocument,
  getDocument,
  updatePage,
  type PageContent,
  type PageRecord,
} from '../storage/db'
import type { RenderParams } from '../types'
import { navigate } from './router'
import { addDraft, clearSession, setBusy, startSession, useSession, type Draft, type SessionTarget } from './session'
import { getSettings } from './settings'

const PAGE_THUMB_SIDE = 480

export function notifyError(title: string, error: unknown) {
  console.error(error)
  notifications.show({
    color: 'red',
    title,
    message: error instanceof Error ? error.message : String(error),
  })
}

/** Runs a UI action in the background, reporting failures as a notification. */
export function attempt(errorTitle: string, task: () => Promise<unknown>) {
  task().catch((error: unknown) => notifyError(errorTitle, error))
}

const isImageFile = (file: Blob) =>
  file.type.startsWith('image/') || (file instanceof File && /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name))

function sameTarget(a: SessionTarget, b: SessionTarget): boolean {
  if (a.kind === 'new') return b.kind === 'new'
  if (a.kind === 'append') return b.kind === 'append' && a.docId === b.docId
  return false // a page edit is never extended
}

/** Keeps the current unsaved scan when it targets the same document, otherwise starts over. */
function prepareSession(target: SessionTarget) {
  const session = useSession.getState()
  if (!session.drafts.length || !sameTarget(session.target, target)) startSession(target)
}

// ---- Adding photos ---------------------------------------------------------------------------

/** Normalizes a photo in the worker, detects the document and adds it to the session. */
export async function ingestPhoto(file: Blob): Promise<Draft> {
  const id = createId()
  const { maxSourceSide, defaultAspect, defaultDewarp, defaultFilter } = getSettings()
  const result = await scanner.ingest({ key: id, file, maxSide: maxSourceSide })
  const draft: Draft = {
    id,
    source: result.source,
    sourceUrl: URL.createObjectURL(result.source),
    thumbUrl: URL.createObjectURL(result.thumb),
    width: result.width,
    height: result.height,
    detection: result.detection,
    params: {
      corners: result.detection.corners,
      outline: result.detection.outline,
      dewarp: defaultDewarp,
      aspect: defaultAspect,
      filter: defaultFilter,
      rotation: 0,
    },
  }
  addDraft(draft)
  return draft
}

/** Adds picked, dropped or pasted images to the current session. Returns how many were added. */
export async function addImages(files: Blob[]): Promise<number> {
  if (!files.length) return 0 // picker cancelled
  const images = files.filter(isImageFile)
  if (!images.length) {
    notifications.show({ color: 'yellow', title: 'Không có ảnh', message: 'Hãy chọn tệp ảnh (JPG, PNG, WEBP, HEIC…).' })
    return 0
  }
  let added = 0
  let failed = 0
  try {
    for (const [index, file] of images.entries()) {
      setBusy({
        label: images.length > 1 ? `Đang nhận diện ảnh ${index + 1}/${images.length}` : 'Đang nhận diện tài liệu',
        done: index,
        total: images.length,
      })
      try {
        await ingestPhoto(file)
        added++
      } catch (error) {
        console.error(error)
        failed++
      }
    }
  } finally {
    setBusy(null)
  }
  if (failed) {
    notifications.show({
      color: 'red',
      title: 'Không đọc được ảnh',
      message: `${failed} ảnh không giải mã được trên trình duyệt này.`,
    })
  }
  return added
}

/** Imports images for `target` and opens the editor. */
export async function importAndEdit(files: Blob[], target: SessionTarget) {
  if (!files.length) return
  prepareSession(target)
  if (await addImages(files)) navigate('/edit')
}

export function openCamera(target: SessionTarget) {
  prepareSession(target)
  navigate('/camera')
}

/** Opens a stored page in the editor to change its crop, filter or rotation. */
export function editPage(page: PageRecord) {
  startSession({ kind: 'replace', docId: page.docId, pageId: page.id })
  addDraft({
    id: createId(),
    source: page.source,
    sourceUrl: URL.createObjectURL(page.source),
    thumbUrl: URL.createObjectURL(page.thumb),
    width: page.sourceWidth,
    height: page.sourceHeight,
    detection: null,
    params: page.params,
  })
  navigate('/edit')
}

// ---- Saving ----------------------------------------------------------------------------------

async function renderFull(key: string, source: Blob, params: RenderParams) {
  const result = await scanner.render({
    key,
    source,
    params,
    quality: 'full',
    jpegQuality: getSettings().jpegQuality,
    thumbSide: PAGE_THUMB_SIDE,
  })
  return { image: result.image, width: result.width, height: result.height, thumb: result.thumb ?? result.image }
}

/** Renders every draft at full resolution and stores it. Returns the document id. */
export async function saveSession(): Promise<string> {
  const { drafts, target } = useSession.getState()
  const pages: PageContent[] = []
  try {
    for (const [index, draft] of drafts.entries()) {
      setBusy({ label: `Đang xử lý trang ${index + 1}/${drafts.length}`, done: index, total: drafts.length })
      const rendered = await renderFull(draft.id, draft.source, draft.params)
      pages.push({
        ...rendered,
        params: draft.params,
        source: draft.source,
        sourceWidth: draft.width,
        sourceHeight: draft.height,
      })
    }
    setBusy({ label: 'Đang lưu vào thiết bị', done: drafts.length, total: drafts.length })

    let docId: string
    if (target.kind === 'new') {
      docId = await createDocument(defaultDocumentName(), pages)
    } else if (target.kind === 'append') {
      await appendPages(target.docId, pages)
      docId = target.docId
    } else {
      await updatePage(target.pageId, pages[0])
      docId = target.docId
    }

    drafts.forEach((draft) => void scanner.release(draft.id).catch(() => {}))
    clearSession()
    void requestPersistentStorage()
    return docId
  } finally {
    setBusy(null)
  }
}

/** Re-renders a stored page from its source photo with changed parameters (e.g. rotation). */
export async function updatePageParams(page: PageRecord, patch: Partial<RenderParams>) {
  const params = { ...page.params, ...patch }
  const rendered = await renderFull(page.id, page.source, params)
  await updatePage(page.id, {
    ...rendered,
    params,
    source: page.source,
    sourceWidth: page.sourceWidth,
    sourceHeight: page.sourceHeight,
  })
}

/** Asks the browser not to evict our IndexedDB data under storage pressure. */
async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist()
  } catch {
    // Not supported or denied: data still works, it is just evictable.
  }
}

// ---- Export ----------------------------------------------------------------------------------

const readBytes = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer())

async function loadDocument(docId: string) {
  const data = await getDocument(docId)
  if (!data?.pages.length) throw new Error('Tài liệu trống hoặc không còn tồn tại')
  return data
}

export async function exportPdf(docId: string, mode: 'download' | 'share' = 'download') {
  const { doc, pages } = await loadDocument(docId)
  const jpegs = await Promise.all(pages.map((page) => readBytes(page.image)))
  const pdf = buildPdf(jpegs, { pageSize: getSettings().pdfPageSize, title: doc.name })
  const fileName = `${safeFileName(doc.name)}.pdf`
  if (mode === 'share' && (await shareFile(new File([pdf], fileName, { type: 'application/pdf' }), doc.name))) return
  downloadBlob(pdf, fileName)
}

export async function exportImages(docId: string) {
  const { doc, pages } = await loadDocument(docId)
  const base = safeFileName(doc.name)
  if (pages.length === 1) {
    downloadBlob(pages[0].image, `${base}.jpg`)
    return
  }
  const digits = String(pages.length).length
  const entries = await Promise.all(
    pages.map(async (page, index) => ({
      name: `${base}-${String(index + 1).padStart(digits, '0')}.jpg`,
      data: await readBytes(page.image),
    })),
  )
  downloadBlob(buildZip(entries), `${base}.zip`)
}

export function downloadPage(page: PageRecord, docName: string, pageNumber: number) {
  downloadBlob(page.image, `${safeFileName(docName)}-trang-${pageNumber}.jpg`)
}
