import type { DewarpMode, EnhanceMode, Point } from 'docscan'

export type { DewarpMode, EnhanceMode, Point }

/** Document corners normalized to [0, 1] of the source image, ordered TL, TR, BR, BL. */
export type NormQuad = [Point, Point, Point, Point]

/**
 * The page border traced between the corners, normalized like them: it bends with the paper of an
 * open book. Side i runs from corner i to corner i + 1, both included.
 */
export interface PageOutline {
  sides: [Point[], Point[], Point[], Point[]]
  /** Bent enough to be flattened in `auto` mode. */
  curved: boolean
}

/** Real-world proportions used when flattening the page; `auto` estimates them from the corners. */
export type AspectKey = 'auto' | 'a4' | 'letter' | 'card'

/** Clockwise rotation applied after the scan filter. */
export type Rotation = 0 | 90 | 180 | 270

export type PdfPageSize = 'auto' | 'a4' | 'letter'

export interface Detection {
  found: boolean
  /**
   * docscan's score in [0, 1], on one scale with or without the page model: above ~0.7 the outline
   * is almost always right; below `LOW_CONFIDENCE` the user should check it.
   */
  confidence: number
  corners: NormQuad
  /** The page segmentation model (docscan-ml) took part: the photo was hard for edges alone. */
  usedModel: boolean
  /** The border between `corners`; null when no page was found. */
  outline: PageOutline | null
}

/** Below this confidence a found outline is shown as uncertain (the live camera's bar too). */
export const LOW_CONFIDENCE = 0.5

/** Everything needed to re-create a scanned page from its source photo. */
export interface RenderParams {
  corners: NormQuad
  /** Flattening of curved pages. Missing on pages saved by older versions, which stay flat crops. */
  dewarp?: DewarpMode
  /** The border traced for exactly these `corners`; missing (traced when needed) after they change. */
  outline?: PageOutline | null
  aspect: AspectKey
  filter: EnhanceMode
  rotation: Rotation
}

/** True when the page is rendered along its curved border instead of as a flat quad. */
export const isFlattened = ({ dewarp, outline }: RenderParams) =>
  dewarp === 'always' || (dewarp === 'auto' && !!outline?.curved)

export const DEWARP_MODES: { value: DewarpMode; label: string }[] = [
  { value: 'auto', label: 'Tự động' },
  { value: 'always', label: 'Luôn nắn' },
  { value: 'off', label: 'Tắt' },
]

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
