import { Tooltip } from '@mantine/core'
import { IconAlertTriangle, IconCameraPlus, IconPhotoPlus, IconX } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { isValidQuad } from '../../lib/geometry'
import { scanner } from '../../scanner/client'
import { removeDrafts, setActiveDraft, type Draft } from '../../state/session'
import { LOW_CONFIDENCE } from '../../types'

interface DraftStripProps {
  drafts: Draft[]
  activeId: string
  onAddCamera?: () => void
  onAddFiles?: () => void
}

/** All photos of the current scan; pick one to edit, remove it, or add more. */
export function DraftStrip({ drafts, activeId, onAddCamera, onAddFiles }: DraftStripProps) {
  return (
    <div className="shrink-0 border-t border-white/6 bg-[#0e1014] pb-[env(safe-area-inset-bottom)]">
      <div className="scrollbar-none flex items-center gap-2.5 overflow-x-auto px-3 py-3 sm:px-4">
        {drafts.map((draft, index) => {
          const active = draft.id === activeId
          const { detection } = draft
          const warning =
            !isValidQuad(draft.params.corners) || (!!detection && (!detection.found || detection.confidence < LOW_CONFIDENCE))
          return (
            <div key={draft.id} className="relative shrink-0 pt-1.5 pr-1.5">
              <button
                type="button"
                aria-label={`Ảnh ${index + 1}`}
                aria-current={active}
                onClick={() => setActiveDraft(draft.id)}
                className={`relative block h-16 w-12 overflow-hidden rounded-lg border-2 transition ${
                  active ? 'border-brand-4 shadow-[0_0_0_3px_rgba(120,128,253,0.25)]' : 'border-white/10 opacity-60 hover:opacity-100'
                }`}
              >
                <img src={draft.thumbUrl} alt="" draggable={false} className="size-full object-cover" />
                <span className="absolute bottom-0.5 left-0.5 rounded bg-black/75 px-1 text-[10px] font-bold">{index + 1}</span>
                {warning && (
                  <span className="absolute top-0.5 right-0.5 grid size-4 place-items-center rounded-full bg-amber-400 text-black">
                    <IconAlertTriangle size={10} stroke={2.5} />
                  </span>
                )}
              </button>
              {active && drafts.length > 1 && (
                <button
                  type="button"
                  aria-label={`Bỏ ảnh ${index + 1}`}
                  onClick={() => {
                    void scanner.release(draft.id).catch(() => {})
                    removeDrafts([draft.id])
                  }}
                  className="absolute top-0 right-0 grid size-5 place-items-center rounded-full bg-neutral-600 text-white ring-2 ring-[#0e1014] transition hover:bg-red-500"
                >
                  <IconX size={11} stroke={3} />
                </button>
              )}
            </div>
          )
        })}

        {onAddCamera && (
          <AddButton label="Chụp thêm" onClick={onAddCamera}>
            <IconCameraPlus size={20} stroke={1.6} />
          </AddButton>
        )}
        {onAddFiles && (
          <AddButton label="Thêm ảnh từ thiết bị" onClick={onAddFiles}>
            <IconPhotoPlus size={20} stroke={1.6} />
          </AddButton>
        )}
      </div>
    </div>
  )
}

function AddButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        className="mt-1.5 grid h-16 w-12 shrink-0 place-items-center rounded-lg border-2 border-dashed border-white/15 text-white/55 transition hover:border-brand-4 hover:text-brand-3"
      >
        {children}
      </button>
    </Tooltip>
  )
}
