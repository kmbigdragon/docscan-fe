import type { Detection, EnhanceMode, NormQuad, PageOutline, RenderParams } from '../types'

export interface IngestResult {
  /** The photo re-encoded as JPEG: EXIF orientation applied, longest side capped. */
  source: Blob
  width: number
  height: number
  thumb: Blob
  detection: Detection
}

export interface RenderResult {
  image: Blob
  width: number
  height: number
  thumb?: Blob
}

export interface RenderRequest {
  /** Cache key of the source in the worker (draft or page id). */
  key: string
  source: Blob
  params: RenderParams
  /** `preview` renders from a ~1600px copy, `full` from the whole source. */
  quality: 'preview' | 'full'
  jpegQuality: number
  /** Also return a thumbnail whose longest side is this many pixels. */
  thumbSide?: number
}

export interface VariantsRequest {
  key: string
  source: Blob
  /** The filter is ignored: every filter is rendered. */
  params: RenderParams
  /** Longest side of each variant. */
  side: number
}

/** The docscan-ml page segmentation model, once loaded. */
export interface ModelInfo {
  /** docscan-ml version (the same as docscan's). */
  version: string
  name: string
  parameters: number
}

/**
 * Detection requests say whether docscan-ml may run (the "smart detection" setting). The worker
 * then runs it only on photos the classical detector is unsure about.
 */
interface WithModel {
  useModel: boolean
}

/** Worker methods: request payload and result type. */
export interface ScannerApi {
  init: { req: Record<string, never>; res: { version: string } }
  /** Downloads docscan-ml ahead of the first hard photo. */
  loadModel: { req: Record<string, never>; res: ModelInfo }
  ingest: { req: { key: string; file: Blob; maxSide: number } & WithModel; res: IngestResult }
  detect: { req: { key: string; source: Blob } & WithModel; res: Detection }
  /** Live camera: uses the model only once it is loaded, never waits for it. */
  detectFrame: { req: { frame: ImageData } & WithModel; res: Detection }
  /** Follows the page border between corners the user placed. */
  trace: { req: { key: string; source: Blob; corners: NormQuad }; res: PageOutline | null }
  render: { req: RenderRequest; res: RenderResult }
  variants: { req: VariantsRequest; res: Record<EnhanceMode, Blob> }
  release: { req: { key: string }; res: null }
}

export type Method = keyof ScannerApi

export type WorkerRequest = {
  [M in Method]: { id: number; method: M; payload: ScannerApi[M]['req'] }
}[Method]

export type WorkerResponse = { id: number; ok: true; result: unknown } | { id: number; ok: false; error: string }
