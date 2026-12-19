import type { NormQuad, PageOutline, Point } from '../types'

export const FULL_FRAME: NormQuad = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
]

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export const clampPoint = ({ x, y }: Point): Point => ({ x: clamp(x, 0, 1), y: clamp(y, 0, 1) })

/** Signed area (shoelace); positive for clockwise corners on screen (y pointing down). */
export function quadArea(quad: readonly Point[]): number {
  let sum = 0
  quad.forEach((a, i) => {
    const b = quad[(i + 1) % quad.length]
    sum += a.x * b.y - b.x * a.y
  })
  return sum / 2
}

/**
 * True when the corners form a convex quad in docscan's order (TL, TR, BR, BL, clockwise on
 * screen) covering at least `minArea` of the image. Holds in normalized coordinates as well,
 * since scaling x and y independently keeps convexity and orientation.
 */
export function isValidQuad(quad: NormQuad, minArea = 0.004): boolean {
  const turns = quad.map((a, i) => {
    const b = quad[(i + 1) % 4]
    const c = quad[(i + 2) % 4]
    return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)
  })
  return turns.every((turn) => turn > 0) && quadArea(quad) >= minArea
}

/** Re-orders four points as TL, TR, BR, BL (e.g. after the user dragged corners past each other). */
export function orderQuad(points: readonly Point[]): NormQuad {
  const cx = points.reduce((sum, p) => sum + p.x, 0) / points.length
  const cy = points.reduce((sum, p) => sum + p.y, 0) / points.length
  const sorted = [...points].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx))
  let first = 0
  sorted.forEach((p, i) => {
    if (p.x + p.y < sorted[first].x + sorted[first].y) first = i
  })
  return [0, 1, 2, 3].map((i) => sorted[(first + i) % 4]) as NormQuad
}

export const lerpQuad = (from: NormQuad, to: NormQuad, t: number): NormQuad =>
  from.map((p, i) => ({ x: p.x + (to[i].x - p.x) * t, y: p.y + (to[i].y - p.y) * t })) as NormQuad

/**
 * The border traced for `corners`, with the sides of an earlier border kept where neither end
 * moved: correcting one corner must not change the opposite sides.
 */
export function keepUnmovedSides(
  traced: PageOutline,
  corners: NormQuad,
  previous: { corners: NormQuad; outline: PageOutline } | undefined,
): PageOutline {
  if (!previous) return traced
  const unmoved = corners.map((p, i) => p.x === previous.corners[i].x && p.y === previous.corners[i].y)
  const kept = corners.map((_, i) => unmoved[i] && unmoved[(i + 1) % 4])
  return {
    sides: traced.sides.map((side, i) => (kept[i] ? previous.outline.sides[i] : side)) as PageOutline['sides'],
    curved: traced.curved || (kept.includes(true) && previous.outline.curved),
  }
}

/** Largest distance any corner moved, in normalized units. */
export const maxCornerShift = (a: NormQuad, b: NormQuad) =>
  Math.max(...a.map((p, i) => Math.hypot(p.x - b[i].x, p.y - b[i].y)))
