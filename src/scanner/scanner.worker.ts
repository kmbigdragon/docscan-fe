// Hosts the docscan WebAssembly module off the main thread. Besides calling docscan, the worker
// decodes and encodes images itself (createImageBitmap + OffscreenCanvas), so the page only ever
// handles Blobs and never blocks on a 12-megapixel photo.

import { AspectRatio, createDocScanner, type DocScanner, type Quad, type RgbaImage } from 'docscan'
import wasmUrl from 'docscan/docscan.wasm?url'
import type { PageSegmenter } from 'docscan-ml'
import modelWasmUrl from 'docscan-ml/docscan-ml.wasm?url'
import type { AspectKey, Detection, EnhanceMode, NormQuad, RenderParams, Rotation } from '../types'
import type { Method, ScannerApi, WorkerRequest, WorkerResponse } from './protocol'

const scannerReady = createDocScanner({ locateFile: () => wasmUrl })

// ---- docscan-ml ------------------------------------------------------------------------------
// The page segmentation model is a separate ~0.5 MB module: Vite puts the dynamic import in its own
// chunk, so the core scanner starts as fast as without it. docscan only runs the model on photos
// its classical detector is unsure about (about a quarter of them).

let modelLoading: Promise<PageSegmenter> | undefined
/** Set once loaded: live camera frames use the model from then on, and never wait for it. */
let loadedModel: PageSegmenter | undefined

function loadSegmenter(): Promise<PageSegmenter> {
  if (!modelLoading) {
    const loading = import('docscan-ml')
      .then(({ createPageSegmenter }) => createPageSegmenter({ locateFile: () => modelWasmUrl }))
      .then((model) => (loadedModel = model))
    // A failed download (e.g. offline) is tried again by the next photo.
    loading.catch(() => {
      if (modelLoading === loading) modelLoading = undefined
    })
    modelLoading = loading
  }
  return modelLoading
}

/** The model for one detection; undefined (classical detection only) if it is off or unavailable. */
async function modelFor(useModel: boolean): Promise<PageSegmenter | undefined> {
  if (!useModel) return undefined
  try {
    return await loadSegmenter()
  } catch (error) {
    console.warn('docscan-ml unavailable, detecting without it:', error)
    return undefined
  }
}

const DETECT_SIDE = 1024 // docscan works at 640px internally; a bit more keeps corners precise
const PREVIEW_SIDE = 1600
const THUMB_SIDE = 240
const CACHE_SIZE = 2

const ASPECT_RATIOS: Record<AspectKey, number | undefined> = {
  auto: undefined,
  a4: AspectRatio.A4,
  letter: AspectRatio.LETTER,
  card: AspectRatio.ID_CARD,
}

const FILTER_MODES: EnhanceMode[] = ['magic', 'none', 'gray', 'bw']

// ---- Decoded sources, kept for the photo being edited ----------------------------------------

interface Source {
  bitmap: ImageBitmap
  preview?: ImageData
}

const sources = new Map<string, Source>()

function remember(key: string, source: Source) {
  const previous = sources.get(key)
  if (previous && previous !== source) previous.bitmap.close()
  sources.delete(key)
  sources.set(key, source)
  for (const [oldKey, old] of sources) {
    if (sources.size <= CACHE_SIZE) break
    old.bitmap.close()
    sources.delete(oldKey)
  }
}

async function decode(blob: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(blob, { imageOrientation: 'from-image' })
  } catch (error) {
    // Older engines only know 'none' | 'flipY' and reject the option value itself.
    if (error instanceof TypeError) return createImageBitmap(blob)
    throw error
  }
}

async function getSource(key: string, blob: Blob): Promise<Source> {
  const source = sources.get(key) ?? { bitmap: await decode(blob) }
  remember(key, source)
  return source
}

function previewOf(source: Source): ImageData {
  source.preview ??= pixels(drawScaled(source.bitmap, PREVIEW_SIDE))
  return source.preview
}

// ---- Canvas helpers --------------------------------------------------------------------------

function context2d(canvas: OffscreenCanvas): OffscreenCanvasRenderingContext2D {
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('OffscreenCanvas 2D không khả dụng trên trình duyệt này')
  return context
}

function fitSize(width: number, height: number, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

function drawScaled(image: ImageBitmap | OffscreenCanvas, maxSide: number): OffscreenCanvas {
  const { width, height } = fitSize(image.width, image.height, maxSide)
  const canvas = new OffscreenCanvas(width, height)
  const context = context2d(canvas)
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, width, height)
  return canvas
}

function pixels(canvas: OffscreenCanvas): ImageData {
  return context2d(canvas).getImageData(0, 0, canvas.width, canvas.height)
}

/** Paints a docscan result, rotated clockwise by `rotation` degrees. */
function paint(image: RgbaImage, rotation: Rotation): OffscreenCanvas {
  const flat = new OffscreenCanvas(image.width, image.height)
  context2d(flat).putImageData(new ImageData(image.data, image.width, image.height), 0, 0)
  if (rotation === 0) return flat

  const sideways = rotation === 90 || rotation === 270
  const rotated = new OffscreenCanvas(sideways ? image.height : image.width, sideways ? image.width : image.height)
  const context = context2d(rotated)
  context.translate(rotated.width / 2, rotated.height / 2)
  context.rotate((rotation * Math.PI) / 180)
  context.drawImage(flat, -image.width / 2, -image.height / 2)
  return rotated
}

const jpeg = (canvas: OffscreenCanvas, quality: number) => canvas.convertToBlob({ type: 'image/jpeg', quality })

// ---- docscan calls ---------------------------------------------------------------------------

function toPixels(corners: NormQuad, width: number, height: number): Quad {
  return corners.map(({ x, y }) => ({ x: x * width, y: y * height })) as Quad
}

function detectIn(scanner: DocScanner, image: ImageData, model: PageSegmenter | undefined, minAreaRatio?: number): Detection {
  const { found, confidence, corners, usedPageMask } = scanner.detect(image, { minAreaRatio, segmenter: model })
  return {
    found,
    confidence,
    corners: corners.map(({ x, y }) => ({ x: x / image.width, y: y / image.height })) as NormQuad,
    usedModel: usedPageMask,
  }
}

function warp(scanner: DocScanner, image: ImageData, corners: NormQuad, aspect: AspectKey, maxOutputSize?: number) {
  return scanner.warp(image, toPixels(corners, image.width, image.height), {
    aspectRatio: ASPECT_RATIOS[aspect],
    maxOutputSize,
  })
}

function renderPage(scanner: DocScanner, image: ImageData, params: RenderParams, maxOutputSize?: number) {
  const page = warp(scanner, image, params.corners, params.aspect, maxOutputSize)
  return paint(params.filter === 'none' ? page : scanner.enhance(page, params.filter), params.rotation)
}

// ---- Methods ---------------------------------------------------------------------------------

type Handlers = { [M in Method]: (payload: ScannerApi[M]['req']) => Promise<ScannerApi[M]['res']> }

const handlers: Handlers = {
  async init() {
    return { version: (await scannerReady).version }
  },

  async loadModel() {
    const model = await loadSegmenter()
    const info = model.modelInfo
    return { version: model.version, name: info?.name ?? 'custom', parameters: info?.parameters ?? 0 }
  },

  async ingest({ key, file, maxSide, useModel }) {
    const scanner = await scannerReady
    const model = await modelFor(useModel)
    const original = await decode(file)
    const canvas = drawScaled(original, maxSide)
    original.close()

    // Work from the local canvas: a cached bitmap may be evicted by another request meanwhile.
    const detection = detectIn(scanner, pixels(drawScaled(canvas, DETECT_SIDE)), model)
    remember(key, { bitmap: await createImageBitmap(canvas) })
    const [source, thumb] = await Promise.all([jpeg(canvas, 0.92), jpeg(drawScaled(canvas, THUMB_SIDE), 0.8)])
    return { source, width: canvas.width, height: canvas.height, thumb, detection }
  },

  async detect({ key, source, useModel }) {
    const scanner = await scannerReady
    const model = await modelFor(useModel)
    const { bitmap } = await getSource(key, source)
    return detectIn(scanner, pixels(drawScaled(bitmap, DETECT_SIDE)), model)
  },

  async detectFrame({ frame, useModel }) {
    return detectIn(await scannerReady, frame, useModel ? loadedModel : undefined, 0.12)
  },

  async render({ key, source, params, quality, jpegQuality, thumbSide }) {
    const scanner = await scannerReady
    const entry = await getSource(key, source)
    const canvas =
      quality === 'preview'
        ? renderPage(scanner, previewOf(entry), params, PREVIEW_SIDE)
        : renderPage(scanner, pixels(drawScaled(entry.bitmap, Infinity)), params)
    const [image, thumb] = await Promise.all([
      jpeg(canvas, jpegQuality),
      thumbSide ? jpeg(drawScaled(canvas, thumbSide), 0.82) : undefined,
    ])
    return { image, width: canvas.width, height: canvas.height, thumb }
  },

  async variants({ key, source, corners, aspect, rotation, side }) {
    const scanner = await scannerReady
    const page = warp(scanner, previewOf(await getSource(key, source)), corners, aspect, side)
    const blobs = await Promise.all(
      FILTER_MODES.map((mode) => jpeg(paint(mode === 'none' ? page : scanner.enhance(page, mode), rotation), 0.8)),
    )
    return Object.fromEntries(FILTER_MODES.map((mode, i) => [mode, blobs[i]])) as Record<EnhanceMode, Blob>
  },

  async release({ key }) {
    sources.get(key)?.bitmap.close()
    sources.delete(key)
    return null
  },
}

self.addEventListener('message', async (event: MessageEvent<WorkerRequest>) => {
  const { id, method, payload } = event.data
  let response: WorkerResponse
  try {
    const handler = handlers[method] as (payload: unknown) => Promise<unknown>
    response = { id, ok: true, result: await handler(payload) }
  } catch (error) {
    response = { id, ok: false, error: error instanceof Error ? error.message : String(error) }
  }
  self.postMessage(response)
})
