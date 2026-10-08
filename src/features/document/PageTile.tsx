import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Loader, Tooltip } from '@mantine/core'
import { IconArrowsMaximize, IconCrop, IconRotate, IconRotateClockwise, IconTrash } from '@tabler/icons-react'
import type { ComponentType, MouseEvent } from 'react'
import type { PageRecord } from '../../storage/db'
import { pageUrl } from '../../storage/hooks'

export interface PageActions {
  open: () => void
  edit: () => void
  rotate: (direction: 1 | -1) => void
  remove: () => void
}

export function PageTile({ page, number, busy, actions }: { page: PageRecord; number: number; busy: boolean; actions: PageActions }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: page.id })

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`group relative ${isDragging ? 'z-10' : ''}`}
    >
      <div
        {...attributes}
        {...listeners}
        aria-label={`Trang ${number}. Nhấn để xem, giữ và kéo để sắp xếp`}
        onClick={actions.open}
        className={`bg-dots relative aspect-3/4 cursor-grab touch-manipulation overflow-hidden rounded-xl border bg-surface-2/60 transition duration-200 select-none active:cursor-grabbing ${
          isDragging
            ? 'scale-[1.04] border-brand-5 shadow-2xl ring-4 ring-brand-5/20'
            : 'border-line shadow-sm hover:-translate-y-0.5 hover:shadow-lg'
        }`}
      >
        <img
          src={pageUrl(page, 'thumb')}
          alt=""
          draggable={false}
          className="size-full object-contain p-2 drop-shadow-[0_6px_10px_rgba(0,0,0,0.18)]"
        />

        <span className="absolute top-2 left-2 grid h-6 min-w-6 place-items-center rounded-full bg-black/70 px-1.5 text-[11px] font-bold text-white backdrop-blur-sm">
          {number}
        </span>

        {busy && (
          <div className="absolute inset-0 grid animate-fade-in place-items-center bg-surface/70 backdrop-blur-[2px]">
            <Loader size="sm" />
          </div>
        )}

        <div
          className="absolute inset-x-2 bottom-2 flex justify-center gap-0.5 rounded-full bg-black/75 p-1 opacity-0 backdrop-blur transition group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:hidden"
          onPointerDown={(event) => event.stopPropagation()}
          onMouseDown={(event) => event.stopPropagation()}
          onTouchStart={(event) => event.stopPropagation()}
        >
          <TileButton label="Xem" icon={IconArrowsMaximize} onClick={actions.open} />
          <TileButton label="Cắt & lọc lại" icon={IconCrop} onClick={actions.edit} />
          <TileButton label="Xoay trái" icon={IconRotate} onClick={() => actions.rotate(-1)} />
          <TileButton label="Xoay phải" icon={IconRotateClockwise} onClick={() => actions.rotate(1)} />
          <TileButton label="Xoá trang" icon={IconTrash} onClick={actions.remove} danger />
        </div>
      </div>
      <p className="mt-2 flex justify-between px-0.5 text-xs text-muted">
        <span className="font-medium text-ink">Trang {number}</span>
        <span>
          {page.width}×{page.height}
        </span>
      </p>
    </div>
  )
}

function TileButton(props: { label: string; icon: ComponentType<{ size?: number }>; onClick: () => void; danger?: boolean }) {
  const Icon = props.icon
  return (
    <Tooltip label={props.label}>
      <button
        type="button"
        aria-label={props.label}
        onClick={(event: MouseEvent) => {
          event.stopPropagation()
          props.onClick()
        }}
        className={`grid size-8 place-items-center rounded-full text-white/90 transition hover:text-white ${
          props.danger ? 'hover:bg-red-500/80' : 'hover:bg-white/15'
        }`}
      >
        <Icon size={16} />
      </button>
    </Tooltip>
  )
}
