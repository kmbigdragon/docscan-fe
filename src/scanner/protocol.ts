import type { AspectKey, Detection, EnhanceMode, NormQuad, RenderParams, Rotation } from '../types'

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
  corners: NormQuad
  aspect: AspectKey
  rotation: Rotation
  /** Longest side of each variant. */
  side: number
}

/** Worker methods: request payload and result type. */
export interface ScannerApi {
  init: { req: Record<string, never>; res: { version: string } }
  ingest: { req: { key: string; file: Blob; maxSide: number }; res: IngestResult }
  detect: { req: { key: string; source: Blob }; res: Detection }
  detectFrame: { req: { frame: ImageData }; res: Detection }
  render: { req: RenderRequest; res: RenderResult }
  variants: { req: VariantsRequest; res: Record<EnhanceMode, Blob> }
  release: { req: { key: string }; res: null }
}

export type Method = keyof ScannerApi

export type WorkerRequest = {
  [M in Method]: { id: number; method: M; payload: ScannerApi[M]['req'] }
}[Method]

export type WorkerResponse = { id: number; ok: true; result: unknown } | { id: number; ok: false; error: string }
