import { FileButton, Loader, Tooltip } from '@mantine/core'
import {
  IconBolt,
  IconBoltOff,
  IconCameraOff,
  IconCameraRotate,
  IconCheck,
  IconChevronRight,
  IconFocusCentered,
  IconHandStop,
  IconPhoto,
  IconScan,
  IconX,
} from '@tabler/icons-react'
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { confirmDanger } from '../../components/dialogs'
import { clamp, lerpQuad, maxCornerShift } from '../../lib/geometry'
import { scanner } from '../../scanner/client'
import { addImages, ingestPhoto, notifyError } from '../../state/actions'
import { goBack, navigate } from '../../state/router'
import { removeDrafts, useSession } from '../../state/session'
import { useSettings } from '../../state/settings'
import type { Detection, NormQuad } from '../../types'

const FRAME_SIDE = 480 // live detection runs on a small copy of the video frame
const DETECT_INTERVAL_MS = 90
const MIN_CONFIDENCE = 0.5
const STILL_SHIFT = 0.02 // corners moving less than this (normalized) count as "held still"
const REARM_SHIFT = 0.07 // movement that re-arms auto-capture after a shot (e.g. turning the page)
const HOLD_MS = 1100
const RING = 2 * Math.PI * 36

type CameraState = { status: 'starting' } | { status: 'live' } | { status: 'error'; message: string }
type Hint = 'searching' | 'moving' | 'still' | 'captured'

interface Tracker {
  target: NormQuad | null
  shown: NormQuad | null
  opacity: number
  last: NormQuad | null
  lost: number
  stillSince: number | null
  /** Outline held still long enough to shoot (drawn green). */
  still: boolean
  /** False after a shot until the page moves or is lost (no repeated captures of one page). */
  armed: boolean
  progress: number
}

type TorchCapabilities = MediaTrackCapabilities & { torch?: boolean }
type TorchConstraints = MediaTrackConstraintSet & { torch?: boolean }

/** getUserMedia is missing on insecure origins (plain http other than localhost) and old browsers. */
const cameraSupported = () => typeof navigator.mediaDevices?.getUserMedia === 'function'

function describeError(error: unknown): string {
  if (!window.isSecureContext) return 'Camera chỉ hoạt động qua HTTPS hoặc localhost.'
  switch ((error as DOMException)?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Quyền dùng camera đã bị từ chối. Hãy cho phép trong cài đặt trình duyệt rồi thử lại.'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'Không tìm thấy camera trên thiết bị này.'
    case 'NotReadableError':
      return 'Camera đang được ứng dụng khác sử dụng.'
    default:
      return error instanceof Error ? error.message : 'Không mở được camera.'
  }
}

export function CameraPage({ returnToEditor }: { returnToEditor: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const outlineRef = useRef<SVGPathElement>(null)
  const ringRef = useRef<SVGCircleElement>(null)
  const trackRef = useRef<MediaStreamTrack | null>(null)
  const capturingRef = useRef(false)
  const tracker = useRef<Tracker>({
    target: null,
    shown: null,
    opacity: 0,
    last: null,
    lost: 0,
    stillSince: null,
    still: false,
    armed: true,
    progress: 0,
  })

  const [camera, setCamera] = useState<CameraState>(() =>
    cameraSupported()
      ? { status: 'starting' }
      : { status: 'error', message: describeError(new Error('Trình duyệt không hỗ trợ camera.')) },
  )
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')
  const [retry, setRetry] = useState(0)
  const [canSwitch, setCanSwitch] = useState(false)
  const [torch, setTorch] = useState({ supported: false, on: false })
  const [hint, setHint] = useState<Hint>('searching')
  const [flash, setFlash] = useState(0)
  const [pending, setPending] = useState(0)

  const autoCapture = useSettings((state) => state.autoCapture)
  const updateSettings = useSettings((state) => state.update)
  const drafts = useSession((state) => state.drafts)
  const [initialCount] = useState(() => useSession.getState().drafts.length)
  const captured = drafts.slice(initialCount)
  const lastDraft = drafts.at(-1)

  // ---- Camera stream -------------------------------------------------------------------------

  useEffect(() => {
    if (!cameraSupported()) return
    let cancelled = false
    let stream: MediaStream | null = null

    navigator.mediaDevices
      .getUserMedia({
        audio: false,
        video: { facingMode: { ideal: facing }, width: { ideal: 3840 }, height: { ideal: 2160 } },
      })
      .then(async (media) => {
        if (cancelled) {
          media.getTracks().forEach((track) => track.stop())
          return
        }
        stream = media
        const video = videoRef.current!
        video.srcObject = media
        await video.play().catch(() => {})

        const track = media.getVideoTracks()[0]
        trackRef.current = track
        const capabilities = (track.getCapabilities?.() ?? {}) as TorchCapabilities
        setTorch({ supported: !!capabilities.torch, on: false })
        const devices = await navigator.mediaDevices.enumerateDevices().catch(() => [])
        if (cancelled) return
        setCanSwitch(devices.filter((device) => device.kind === 'videoinput').length > 1)
        setCamera({ status: 'live' })
      })
      .catch((error: unknown) => {
        if (!cancelled) setCamera({ status: 'error', message: describeError(error) })
      })

    return () => {
      cancelled = true
      stream?.getTracks().forEach((track) => track.stop())
      trackRef.current = null
    }
  }, [facing, retry])

  // ---- Capture -------------------------------------------------------------------------------

  const capture = async () => {
    const video = videoRef.current
    if (!video || video.readyState < 2 || capturingRef.current) return
    capturingRef.current = true
    tracker.current.armed = false
    tracker.current.stillSince = null
    setFlash((n) => n + 1)
    navigator.vibrate?.(25)
    try {
      const canvas = document.createElement('canvas')
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      canvas.getContext('2d')!.drawImage(video, 0, 0)
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.95))
      if (!blob) throw new Error('Không đọc được khung hình từ camera')
      setPending((n) => n + 1)
      ingestPhoto(blob)
        .catch((error: unknown) => notifyError('Không xử lý được ảnh', error))
        .finally(() => setPending((n) => n - 1))
    } catch (error) {
      notifyError('Không chụp được ảnh', error)
    } finally {
      capturingRef.current = false
    }
  }

  // ---- Live detection ------------------------------------------------------------------------

  const onDetection = useEffectEvent((detection: Detection) => {
    const t = tracker.current
    const now = performance.now()
    if (detection.found && detection.confidence >= MIN_CONFIDENCE) {
      const shift = t.last ? maxCornerShift(t.last, detection.corners) : 1
      t.last = t.target = detection.corners
      t.lost = 0
      if (shift > REARM_SHIFT) t.armed = true
      t.stillSince = shift < STILL_SHIFT ? (t.stillSince ?? now) : null
    } else if (++t.lost >= 3) {
      t.target = t.last = t.stillSince = null
      t.armed = true
    }

    const held = t.stillSince === null ? 0 : now - t.stillSince
    t.still = !!t.target && held > 250
    t.progress = autoCapture && t.armed ? clamp(held / HOLD_MS, 0, 1) : 0
    setHint(!t.target ? 'searching' : autoCapture && !t.armed ? 'captured' : t.still ? 'still' : 'moving')
    if (autoCapture && t.armed && held >= HOLD_MS) void capture()
  })

  useEffect(() => {
    if (camera.status !== 'live') return
    const video = videoRef.current!
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { willReadFrequently: true })!
    let stopped = false
    let timer = 0
    let frame = 0

    const detect = async () => {
      if (stopped) return
      if (video.readyState >= 2 && video.videoWidth && !document.hidden && !capturingRef.current) {
        const scale = Math.min(1, FRAME_SIDE / Math.max(video.videoWidth, video.videoHeight))
        canvas.width = Math.round(video.videoWidth * scale)
        canvas.height = Math.round(video.videoHeight * scale)
        context.drawImage(video, 0, 0, canvas.width, canvas.height)
        try {
          const detection = await scanner.detectFrame(context.getImageData(0, 0, canvas.width, canvas.height))
          if (!stopped) onDetection(detection)
        } catch (error) {
          console.warn(error)
        }
      }
      if (!stopped) timer = window.setTimeout(detect, DETECT_INTERVAL_MS)
    }

    // Draws the outline at display rate, easing toward the latest detection.
    const animate = () => {
      const t = tracker.current
      if (t.target) {
        t.shown = t.shown ? lerpQuad(t.shown, t.target, 0.35) : t.target
        t.opacity = Math.min(1, t.opacity + 0.15)
      } else {
        t.opacity = Math.max(0, t.opacity - 0.08)
      }

      const container = containerRef.current
      const outline = outlineRef.current
      if (container && outline && t.shown && video.videoWidth) {
        // Same mapping as `object-fit: cover`.
        const scale = Math.max(container.clientWidth / video.videoWidth, container.clientHeight / video.videoHeight)
        const offsetX = (container.clientWidth - video.videoWidth * scale) / 2
        const offsetY = (container.clientHeight - video.videoHeight * scale) / 2
        const d = t.shown
          .map(({ x, y }, i) => `${i ? 'L' : 'M'}${offsetX + x * video.videoWidth * scale} ${offsetY + y * video.videoHeight * scale}`)
          .join(' ')
        outline.setAttribute('d', `${d} Z`)
        outline.style.opacity = String(t.opacity)
        outline.dataset.still = String(t.still)
      } else if (outline) {
        outline.style.opacity = String(t.opacity)
      }
      ringRef.current?.setAttribute('stroke-dashoffset', String(RING * (1 - t.progress)))
      frame = requestAnimationFrame(animate)
    }

    void detect()
    frame = requestAnimationFrame(animate)
    return () => {
      stopped = true
      clearTimeout(timer)
      cancelAnimationFrame(frame)
    }
  }, [camera.status])

  // ---- Navigation ----------------------------------------------------------------------------

  const finish = () => {
    if (returnToEditor) goBack('/edit')
    else navigate('/edit', { replace: true })
  }

  const close = () => {
    const back = () => goBack(returnToEditor ? '/edit' : '/')
    if (!captured.length) return back()
    confirmDanger({
      title: 'Bỏ ảnh vừa chụp?',
      message: `${captured.length} ảnh vừa chụp sẽ không được lưu.`,
      confirm: 'Bỏ ảnh',
      onConfirm: () => {
        removeDrafts(captured.map((draft) => draft.id))
        back()
      },
    })
  }

  const importFiles = async (files: File[]) => {
    if (await addImages(files)) finish()
  }

  /** Re-opens the stream (other camera, or after an error). */
  const restart = (change: () => void) => {
    setCamera({ status: 'starting' })
    change()
  }

  const toggleTorch = async () => {
    const track = trackRef.current
    if (!track) return
    const on = !torch.on
    const constraints: TorchConstraints = { torch: on }
    try {
      await track.applyConstraints({ advanced: [constraints] })
      setTorch({ supported: true, on })
    } catch {
      setTorch({ supported: false, on: false })
    }
  }

  const hintText = {
    searching: 'Đưa tài liệu vào khung hình',
    moving: 'Giữ yên máy…',
    still: autoCapture ? 'Đang chụp…' : 'Nhấn nút để chụp',
    captured: 'Đã chụp · đặt trang tiếp theo vào khung',
  }[hint]
  const HintIcon = { searching: IconFocusCentered, moving: IconHandStop, still: IconScan, captured: IconCheck }[hint]

  return (
    <div className="fixed inset-0 z-40 bg-black text-white select-none">
      <div ref={containerRef} className="absolute inset-0 overflow-hidden">
        <video ref={videoRef} playsInline muted autoPlay className="absolute inset-0 size-full object-cover" />
        <svg className="pointer-events-none absolute inset-0 size-full" aria-hidden>
          <path
            ref={outlineRef}
            strokeWidth={3}
            strokeLinejoin="round"
            className="fill-brand-4/15 stroke-brand-4 opacity-0 drop-shadow-[0_0_10px_rgba(120,128,253,0.9)] transition-colors data-[still=true]:fill-emerald-400/10 data-[still=true]:stroke-emerald-400 data-[still=true]:drop-shadow-[0_0_12px_rgba(52,211,153,0.9)]"
          />
        </svg>
      </div>

      {flash > 0 && <div key={`flash-${flash}`} className="pointer-events-none absolute inset-0 animate-flash bg-white" />}

      {camera.status === 'starting' && (
        <div className="absolute inset-0 grid place-items-center">
          <div className="flex flex-col items-center gap-3 text-sm text-white/70">
            <Loader color="white" />
            Đang mở camera…
          </div>
        </div>
      )}

      {camera.status === 'error' && (
        <div className="absolute inset-0 grid place-items-center p-6">
          <div className="w-full max-w-sm animate-rise rounded-3xl border border-white/10 bg-white/6 p-6 text-center backdrop-blur">
            <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-white/10">
              <IconCameraOff size={28} />
            </div>
            <h2 className="mt-4 text-lg font-semibold">Không dùng được camera</h2>
            <p className="mt-2 text-sm text-white/65">{camera.message}</p>
            <div className="mt-6 flex flex-col gap-2">
              <FileButton accept="image/*" capture="environment" multiple onChange={(files) => void importFiles(files)}>
                {(props) => (
                  <button {...props} type="button" className="h-11 rounded-xl bg-brand-6 font-semibold transition hover:bg-brand-5">
                    Chụp bằng ứng dụng camera
                  </button>
                )}
              </FileButton>
              <FileButton accept="image/*" multiple onChange={(files) => void importFiles(files)}>
                {(props) => (
                  <button {...props} type="button" className="h-11 rounded-xl bg-white/10 font-semibold transition hover:bg-white/15">
                    Chọn ảnh có sẵn
                  </button>
                )}
              </FileButton>
              <button type="button" onClick={() => restart(() => setRetry((n) => n + 1))} className="h-10 text-sm text-white/60 hover:text-white">
                Thử lại
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top bar */}
      <div className="absolute inset-x-0 top-0 flex items-center gap-2 bg-linear-to-b from-black/70 to-transparent px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-10">
        <RoundButton label="Đóng" onClick={close}>
          <IconX size={22} />
        </RoundButton>
        <div className="flex flex-1 justify-center">
          {camera.status === 'live' && (
            <p
              key={hint}
              className={`flex animate-fade-in items-center gap-2 rounded-full px-4 py-2 text-sm font-medium backdrop-blur-md ${
                hint === 'still' || hint === 'captured' ? 'bg-emerald-500/85 text-white' : 'bg-black/55'
              }`}
            >
              <HintIcon size={16} />
              {hintText}
            </p>
          )}
        </div>
        {torch.supported ? (
          <RoundButton label={torch.on ? 'Tắt đèn' : 'Bật đèn'} onClick={() => void toggleTorch()} active={torch.on}>
            {torch.on ? <IconBolt size={20} /> : <IconBoltOff size={20} />}
          </RoundButton>
        ) : (
          <div className="size-11" />
        )}
      </div>

      {/* Bottom bar */}
      <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 via-black/50 to-transparent px-5 pt-16 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="mb-5 flex justify-center gap-2">
          <button
            type="button"
            onClick={() => updateSettings({ autoCapture: !autoCapture })}
            aria-pressed={autoCapture}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md transition ${
              autoCapture ? 'bg-white text-neutral-900' : 'bg-white/15 text-white/80'
            }`}
          >
            Tự động chụp: {autoCapture ? 'Bật' : 'Tắt'}
          </button>
          {canSwitch && (
            <button
              type="button"
              onClick={() => restart(() => setFacing((value) => (value === 'environment' ? 'user' : 'environment')))}
              className="flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white/85 backdrop-blur-md transition hover:bg-white/25"
            >
              <IconCameraRotate size={14} />
              Đổi camera
            </button>
          )}
        </div>

        <div className="mx-auto grid max-w-md grid-cols-3 items-center">
          <FileButton accept="image/*" multiple onChange={(files) => void importFiles(files)}>
            {(props) => (
              <Tooltip label="Chọn ảnh có sẵn">
                <button
                  {...props}
                  type="button"
                  aria-label="Chọn ảnh có sẵn"
                  className="grid size-12 place-items-center justify-self-start rounded-full bg-white/15 backdrop-blur-md transition hover:bg-white/25 active:scale-95"
                >
                  <IconPhoto size={22} />
                </button>
              </Tooltip>
            )}
          </FileButton>

          <button
            type="button"
            aria-label="Chụp"
            onClick={() => void capture()}
            disabled={camera.status !== 'live'}
            className="group relative grid size-19.5 place-items-center justify-self-center rounded-full disabled:opacity-40"
          >
            <svg viewBox="0 0 78 78" className="absolute inset-0 -rotate-90" aria-hidden>
              <circle cx={39} cy={39} r={36} fill="none" stroke="rgba(255,255,255,0.95)" strokeWidth={3} />
              <circle
                ref={ringRef}
                cx={39}
                cy={39}
                r={36}
                fill="none"
                stroke="#34d399"
                strokeWidth={4}
                strokeLinecap="round"
                strokeDasharray={RING}
                strokeDashoffset={RING}
              />
            </svg>
            <span className="size-15.5 rounded-full bg-white transition group-active:scale-90" />
          </button>

          <button
            type="button"
            onClick={finish}
            disabled={!drafts.length || pending > 0}
            className="flex h-14 items-center gap-2 justify-self-end rounded-2xl bg-white/15 py-1 pr-3 pl-1 backdrop-blur-md transition hover:bg-white/25 disabled:opacity-40"
          >
            <span className="relative grid h-12 w-9 place-items-center overflow-hidden rounded-lg bg-white/10">
              {lastDraft && <img key={lastDraft.id} src={lastDraft.thumbUrl} alt="" className="size-full animate-rise object-cover" />}
              {pending > 0 && (
                <span className="absolute inset-0 grid place-items-center bg-black/50">
                  <Loader size={14} color="white" />
                </span>
              )}
            </span>
            <span className="text-sm leading-tight font-semibold">
              {drafts.length ? (
                <>
                  Xong
                  <span className="block text-[11px] font-medium text-white/60">{drafts.length + pending} ảnh</span>
                </>
              ) : (
                <span className="text-white/60">0 ảnh</span>
              )}
            </span>
            {drafts.length > 0 && (pending ? null : <IconChevronRight size={16} className="-ml-1 text-white/60" />)}
          </button>
        </div>
      </div>

    </div>
  )
}

function RoundButton(props: { label: string; onClick: () => void; active?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={props.label}
      onClick={props.onClick}
      className={`grid size-11 place-items-center rounded-full backdrop-blur-md transition active:scale-95 ${
        props.active ? 'bg-amber-300 text-neutral-900' : 'bg-black/40 text-white hover:bg-black/60'
      }`}
    >
      {props.children}
    </button>
  )
}
