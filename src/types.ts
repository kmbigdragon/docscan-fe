import type { EnhanceMode, Point } from 'docscan'

export type { EnhanceMode, Point }

/** Document corners normalized to [0, 1] of the source image, ordered TL, TR, BR, BL. */
export type NormQuad = [Point, Point, Point, Point]

/** Real-world proportions used when flattening the page; `auto` estimates them from the corners. */
export type AspectKey = 'auto' | 'a4' | 'letter' | 'card'

/** Clockwise rotation applied after the scan filter. */
export type Rotation = 0 | 90 | 180 | 270

export type PdfPageSize = 'auto' | 'a4' | 'letter'

export interface Detection {
  found: boolean
  /** Heuristic score in [0, 1] reported by docscan. */
  confidence: number
  corners: NormQuad
}

/** Everything needed to re-create a scanned page from its source photo. */
export interface RenderParams {
  corners: NormQuad
  aspect: AspectKey
  filter: EnhanceMode
  rotation: Rotation
}

export const FILTERS: { value: EnhanceMode; label: string }[] = [
  { value: 'magic', label: 'Màu nét' },
  { value: 'none', label: 'Gốc' },
  { value: 'gray', label: 'Xám' },
  { value: 'bw', label: 'Đen trắng' },
]

export const ASPECTS: { value: AspectKey; label: string }[] = [
  { value: 'auto', label: 'Tự động' },
  { value: 'a4', label: 'A4' },
  { value: 'letter', label: 'Letter' },
  { value: 'card', label: 'Thẻ ID' },
]
