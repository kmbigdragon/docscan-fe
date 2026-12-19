import { useElementSize } from '@mantine/hooks'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import { clampPoint, isValidQuad, orderQuad } from '../../lib/geometry'
import type { Draft } from '../../state/session'
import { isFlattened, type NormQuad, type Point } from '../../types'
import { useOutline } from './usePreview'

const PAD = 28 // room around the photo so handles on its border stay reachable
const LOUPE_SIZE = 116
const LOUPE_ZOOM = 2.5
const CORNER_NAMES = ['trên trái', 'trên phải', 'dưới phải', 'dưới trái']

/** The point of a traced side closest to halfway along its chord: where its handle sits. */
function middleOf(side: readonly Point[]): Point {
  const a = side[0]
  const b = side[side.length - 1]
  const target = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  const along = (p: Point) => Math.abs((p.x - target.x) * (b.x - a.x) + (p.y - target.y) * (b.y - a.y))
  const index = side.reduce((best, p, i) => (along(p) < along(side[best]) ? i : best), 0)
  if (side.length > 2) return side[index]
  return target
}

interface DragState {
  kind: 'corner' | 'edge'
  index: number
  pointerId: number
  startX: number
  startY: number
  startCorners: NormQuad
  corners: NormQuad
}

/** The photo with its document outline: drag corners or edges to adjust the crop. */
export function CropStage({ draft, onChange }: { draft: Draft; onChange: (corners: NormQuad) => void }) {
  const { ref, width: stageWidth, height: stageHeight } = useElementSize()
  const imageRef = useRef<HTMLImageElement>(null)
  const [drag, setDrag] = useState<DragState | null>(null)

  useOutline(draft)

  const corners = drag?.corners ?? draft.params.corners
  const valid = isValidQuad(corners)

  // Photo box inside the stage (object-fit: contain with padding).
  const scale = Math.max(0, Math.min((stageWidth - PAD * 2) / draft.width, (stageHeight - PAD * 2) / draft.height))
  const width = draft.width * scale
  const height = draft.height * scale
  const left = (stageWidth - width) / 2
  const top = (stageHeight - height) / 2
  const toScreen = (p: Point) => ({ x: left + p.x * width, y: top + p.y * height })
  const points = corners.map(toScreen)
  // The border bends with the page; straight while dragging, until it has been traced again.
  const sides = !drag && draft.params.outline && isFlattened(draft.params) ? draft.params.outline.sides : null
  const outline = (sides ? sides.flat().map(toScreen) : points).map((p) => `${p.x},${p.y}`).join(' ')

  const begin = (kind: DragState['kind'], index: number) => (event: PointerEvent<SVGGElement>) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({
      kind,
      index,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startCorners: draft.params.corners,
      corners: draft.params.corners,
    })
  }

  const move = (event: PointerEvent<SVGSVGElement>) => {
    if (!drag || event.pointerId !== drag.pointerId || !width) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    const start = drag.startCorners
    let next: NormQuad
    if (drag.kind === 'corner') {
      next = start.map((p, i) => (i === drag.index ? clampPoint({ x: p.x + dx / width, y: p.y + dy / height }) : p)) as NormQuad
    } else {
      // Move the edge along its normal (in screen space) so it does not slide sideways.
      const a = start[drag.index]
      const b = start[(drag.index + 1) % 4]
      const ex = (b.x - a.x) * width
      const ey = (b.y - a.y) * height
      const length = Math.hypot(ex, ey) || 1
      const nx = -ey / length
      const ny = ex / length
      const distance = dx * nx + dy * ny
      const shift = { x: (distance * nx) / width, y: (distance * ny) / height }
      next = start.map((p, i) =>
        i === drag.index || i === (drag.index + 1) % 4 ? clampPoint({ x: p.x + shift.x, y: p.y + shift.y }) : p,
      ) as NormQuad
    }
    setDrag({ ...drag, corners: next })
  }

  const end = (event: PointerEvent<SVGSVGElement>) => {
    if (!drag || event.pointerId !== drag.pointerId) return
    // Corners dragged past each other: restore TL, TR, BR, BL order when that gives a valid quad.
    const reordered = orderQuad(drag.corners)
    onChange(isValidQuad(drag.corners) || !isValidQuad(reordered) ? drag.corners : reordered)
    setDrag(null)
  }

  const nudge = (index: number) => (event: KeyboardEvent<SVGGElement>) => {
    const step = event.shiftKey ? 0.02 : 0.004
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key]
    if (!delta) return
    event.preventDefault()
    onChange(
      corners.map((p, i) => (i === index ? clampPoint({ x: p.x + delta[0], y: p.y + delta[1] }) : p)) as NormQuad,
    )
  }

  const active = drag?.kind === 'corner' ? points[drag.index] : null

  return (
    <div ref={ref} className="absolute inset-0 touch-none overflow-hidden select-none">
      {scale > 0 && (
        <>
          <img
            ref={imageRef}
            src={draft.sourceUrl}
            alt="Ảnh gốc"
            draggable={false}
            style={{ left, top, width, height }}
            className="absolute max-w-none shadow-[0_20px_60px_-15px_rgba(0,0,0,0.9)]"
          />
          <svg className="absolute inset-0 size-full overflow-visible" onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
            <path
              d={`M0 0H${stageWidth}V${stageHeight}H0Z M${outline.replaceAll(' ', ' L')}Z`}
              fillRule="evenodd"
              fill="rgba(6,7,10,0.6)"
              pointerEvents="none"
            />
            <polygon
              points={outline}
              fill={valid ? 'rgba(31,153,140,0.12)' : 'rgba(239,68,68,0.14)'}
              stroke={valid ? '#3aab9e' : '#f87171'}
              strokeWidth={2}
              strokeLinejoin="round"
              pointerEvents="none"
            />

            {points.map((a, i) => {
              const b = points[(i + 1) % 4]
              const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
              const dragging = drag?.kind === 'edge' && drag.index === i
              const middle = sides ? toScreen(middleOf(sides[i])) : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
              return (
                <g
                  key={`edge-${i}`}
                  transform={`translate(${middle.x} ${middle.y}) rotate(${angle})`}
                  onPointerDown={begin('edge', i)}
                  className="cursor-move"
                >
                  <rect x={-22} y={-16} width={44} height={32} fill="transparent" />
                  <rect
                    x={-15}
                    y={-4}
                    width={30}
                    height={8}
                    rx={4}
                    fill={dragging ? '#3aab9e' : '#fff'}
                    stroke={valid ? '#0f7f76' : '#ef4444'}
                    strokeWidth={2}
                  />
                </g>
              )
            })}

            {points.map((p, i) => {
              const dragging = drag?.kind === 'corner' && drag.index === i
              return (
                <g
                  key={`corner-${i}`}
                  transform={`translate(${p.x} ${p.y})`}
                  onPointerDown={begin('corner', i)}
                  onKeyDown={nudge(i)}
                  tabIndex={0}
                  role="button"
                  aria-label={`Góc ${CORNER_NAMES[i]}: dùng phím mũi tên để chỉnh, giữ Shift để chỉnh nhanh`}
                  className="group cursor-grab outline-none active:cursor-grabbing"
                >
                  <circle r={26} fill="transparent" />
                  <circle r={18} fill="rgba(58,171,158,0.25)" className="opacity-0 transition group-focus-visible:opacity-100" />
                  <circle
                    r={dragging ? 6 : 11}
                    fill={dragging ? 'transparent' : '#fff'}
                    stroke={valid ? '#0f7f76' : '#ef4444'}
                    strokeWidth={3}
                    className="transition-[r] duration-150"
                  />
                </g>
              )
            })}
          </svg>

          {active && drag && (
            <Loupe
              imageRef={imageRef}
              corners={drag.corners}
              point={drag.corners[drag.index]}
              sourceWidth={draft.width}
              sourceHeight={draft.height}
              scale={scale}
              side={active.x < stageWidth / 2 ? 'right' : 'left'}
            />
          )}
        </>
      )}
    </div>
  )
}

interface LoupeProps {
  imageRef: RefObject<HTMLImageElement | null>
  corners: NormQuad
  point: Point
  sourceWidth: number
  sourceHeight: number
  /** Screen pixels per source pixel. */
  scale: number
  side: 'left' | 'right'
}

/** Magnified view around the corner being dragged, away from the finger. */
function Loupe({ imageRef, corners, point, sourceWidth, sourceHeight, scale, side }: LoupeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const image = imageRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context || !image?.complete) return

    const dpr = window.devicePixelRatio || 1
    const size = Math.round(LOUPE_SIZE * dpr)
    if (canvas.width !== size) canvas.width = canvas.height = size
    const zoom = scale * LOUPE_ZOOM * dpr // canvas pixels per source pixel

    context.setTransform(1, 0, 0, 1, 0, 0)
    context.fillStyle = '#0b0c0f'
    context.fillRect(0, 0, size, size)
    context.setTransform(zoom, 0, 0, zoom, size / 2 - point.x * sourceWidth * zoom, size / 2 - point.y * sourceHeight * zoom)
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, 0, 0, sourceWidth, sourceHeight)

    context.beginPath()
    corners.forEach(({ x, y }, i) => (i ? context.lineTo(x * sourceWidth, y * sourceHeight) : context.moveTo(x * sourceWidth, y * sourceHeight)))
    context.closePath()
    context.lineWidth = (2 * dpr) / zoom
    context.strokeStyle = '#3aab9e'
    context.stroke()

    context.setTransform(1, 0, 0, 1, 0, 0)
    const c = size / 2
    const arm = 9 * dpr
    context.beginPath()
    context.moveTo(c - arm, c)
    context.lineTo(c + arm, c)
    context.moveTo(c, c - arm)
    context.lineTo(c, c + arm)
    context.lineWidth = 3 * dpr
    context.strokeStyle = 'rgba(0,0,0,0.5)'
    context.stroke()
    context.lineWidth = 1.5 * dpr
    context.strokeStyle = '#fff'
    context.stroke()
  })

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      style={{ width: LOUPE_SIZE, height: LOUPE_SIZE }}
      className={`pointer-events-none absolute top-4 animate-fade-in rounded-full border-[3px] border-white shadow-[0_10px_30px_rgba(0,0,0,0.6)] ${
        side === 'left' ? 'left-4' : 'right-4'
      }`}
    />
  )
}
