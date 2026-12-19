import {
  IconAlertTriangle,
  IconCheck,
  IconCircleCheckFilled,
  IconCopyCheck,
  IconInfoCircle,
  IconMaximize,
  IconRotate,
  IconRotateClockwise,
  IconScan,
} from '@tabler/icons-react'
import { useState, type ReactNode } from 'react'
import { FULL_FRAME, isValidQuad } from '../../lib/geometry'
import { scanner } from '../../scanner/client'
import { notifyError } from '../../state/actions'
import { updateDraft, useSession, type Draft } from '../../state/session'
import { ASPECTS, DEWARP_MODES, FILTERS, isFlattened, LOW_CONFIDENCE, type EnhanceMode, type Rotation } from '../../types'
import { useObjectUrl } from '../../storage/hooks'
import { Chip, PanelLabel, ToolButton } from './controls'
import { useFilterVariants } from './usePreview'

export function CropTools({ draft }: { draft: Draft }) {
  const [detecting, setDetecting] = useState(false)

  const autoDetect = async () => {
    if (draft.detection) {
      updateDraft(draft.id, { params: { corners: draft.detection.corners, outline: draft.detection.outline } })
      return
    }
    setDetecting(true)
    try {
      const detection = await scanner.detect({ key: draft.id, source: draft.source })
      updateDraft(draft.id, { detection, params: { corners: detection.corners, outline: detection.outline } })
    } catch (error) {
      notifyError('Không nhận diện được', error)
    } finally {
      setDetecting(false)
    }
  }

  return (
    <div className="space-y-4">
      <DetectionStatus draft={draft} />
      <div className="scrollbar-none -mx-1 flex items-center gap-1 overflow-x-auto px-1 lg:flex-col lg:items-stretch lg:overflow-visible">
        <ToolButton icon={IconScan} label={detecting ? 'Đang tìm…' : 'Tự động nhận diện'} onClick={autoDetect} disabled={detecting} />
        <ToolButton
          icon={IconMaximize}
          label="Lấy toàn ảnh"
          onClick={() => updateDraft(draft.id, { params: { corners: FULL_FRAME } })}
        />
      </div>
      <div>
        <PanelLabel>Tỉ lệ trang</PanelLabel>
        <div className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1 lg:flex-wrap">
          {ASPECTS.map(({ value, label }) => (
            <Chip key={value} selected={draft.params.aspect === value} onClick={() => updateDraft(draft.id, { params: { aspect: value } })}>
              {label}
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <PanelLabel>Nắn trang cong</PanelLabel>
        <div className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1 lg:flex-wrap">
          {DEWARP_MODES.map(({ value, label }) => (
            <Chip
              key={value}
              selected={(draft.params.dewarp ?? 'off') === value}
              onClick={() => updateDraft(draft.id, { params: { dewarp: value } })}
            >
              {label}
            </Chip>
          ))}
        </div>
        <p className="mt-2 hidden text-xs leading-snug text-white/50 lg:block">{dewarpHint(draft)}</p>
      </div>
    </div>
  )
}

function dewarpHint({ params }: Draft): string {
  const { dewarp = 'off', outline } = params
  if (dewarp === 'off') return 'Chỉ nắn phối cảnh. Bật để làm phẳng trang sách, giấy cong.'
  if (outline === undefined) return 'Đang dò mép giấy…'
  if (isFlattened(params)) return 'Trang được làm phẳng theo đường mép cong.'
  return 'Không thấy mép cong rõ nên chỉ nắn phối cảnh. Nếu trang bị cong, hãy kéo 4 góc về đúng góc giấy.'
}

function DetectionStatus({ draft }: { draft: Draft }) {
  const { detection } = draft
  if (!isValidQuad(draft.params.corners)) {
    return (
      <Status tone="error" icon={<IconAlertTriangle size={16} />}>
        Khung không hợp lệ: các góc bị chéo hoặc quá nhỏ.
      </Status>
    )
  }
  if (!detection) {
    return (
      <Status tone="info" icon={<IconInfoCircle size={16} />}>
        Đang dùng khung đã lưu. Kéo các góc để chỉnh.
      </Status>
    )
  }
  if (!detection.found) {
    return (
      <Status tone="warn" icon={<IconAlertTriangle size={16} />}>
        Không tự tìm thấy viền. Hãy kéo 4 góc khớp mép tài liệu.
      </Status>
    )
  }
  const percent = Math.round(detection.confidence * 100)
  if (detection.confidence < LOW_CONFIDENCE) {
    return (
      <Status tone="warn" icon={<IconAlertTriangle size={16} />}>
        Đã tìm thấy viền nhưng chưa chắc chắn (độ tin cậy {percent}%). Hãy kiểm tra lại 4 góc.
      </Status>
    )
  }
  return (
    <Status tone="ok" icon={<IconCircleCheckFilled size={16} />}>
      Đã nhận diện viền{detection.usedModel && ' (nâng cao)'} · độ tin cậy {percent}%
    </Status>
  )
}

function Status({ tone, icon, children }: { tone: 'ok' | 'warn' | 'error' | 'info'; icon: ReactNode; children: ReactNode }) {
  const colors = {
    ok: 'text-emerald-300',
    warn: 'text-amber-300',
    error: 'text-red-300',
    info: 'text-white/60',
  }[tone]
  return (
    <p className={`flex items-start gap-2 text-[13px] leading-snug ${colors}`}>
      <span className="mt-px shrink-0">{icon}</span>
      {children}
    </p>
  )
}

export function FilterTools({ draft }: { draft: Draft }) {
  const variants = useFilterVariants(draft)
  const draftCount = useSession((state) => state.drafts.length)

  const rotate = (direction: 1 | -1) =>
    updateDraft(draft.id, { params: { rotation: ((draft.params.rotation + direction * 90 + 360) % 360) as Rotation } })

  const applyToAll = () => {
    const { filter } = draft.params
    useSession.getState().drafts.forEach((other) => updateDraft(other.id, { params: { filter } }))
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-2 lg:grid-cols-2 lg:gap-3">
        {FILTERS.map(({ value, label }) => (
          <FilterCard
            key={value}
            label={label}
            blob={variants.value?.[value] ?? null}
            selected={draft.params.filter === value}
            onSelect={() => updateDraft(draft.id, { params: { filter: value as EnhanceMode } })}
          />
        ))}
      </div>
      <div className="scrollbar-none -mx-1 flex gap-1 overflow-x-auto px-1">
        <ToolButton icon={IconRotate} label="Xoay trái" onClick={() => rotate(-1)} />
        <ToolButton icon={IconRotateClockwise} label="Xoay phải" onClick={() => rotate(1)} />
        {draftCount > 1 && <ToolButton icon={IconCopyCheck} label="Lọc tất cả" onClick={applyToAll} />}
      </div>
    </div>
  )
}

function FilterCard(props: { label: string; blob: Blob | null; selected: boolean; onSelect: () => void }) {
  const url = useObjectUrl(props.blob)
  return (
    <button type="button" aria-pressed={props.selected} onClick={props.onSelect} className="group flex min-w-0 flex-col items-center gap-1.5">
      <div
        className={`relative grid aspect-3/4 w-full place-items-center overflow-hidden rounded-lg border-2 bg-white/4 transition ${
          props.selected ? 'border-brand-4' : 'border-transparent group-hover:border-white/20'
        }`}
      >
        {url ? (
          <img src={url} alt="" draggable={false} className="size-full object-contain p-0.5" />
        ) : (
          <div className="size-full animate-pulse bg-white/10" />
        )}
        {props.selected && (
          <span className="absolute right-1 bottom-1 grid size-5 place-items-center rounded-full bg-brand-6 text-white">
            <IconCheck size={12} stroke={3} />
          </span>
        )}
      </div>
      <span className={`truncate text-xs font-medium ${props.selected ? 'text-white' : 'text-white/60'}`}>{props.label}</span>
    </button>
  )
}
