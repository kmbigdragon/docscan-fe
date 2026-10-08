import { ActionIcon, Loader, Modal, Tooltip } from '@mantine/core'
import { useHotkeys } from '@mantine/hooks'
import {
  IconChevronLeft,
  IconChevronRight,
  IconCrop,
  IconDownload,
  IconRotate,
  IconRotateClockwise,
  IconTrash,
  IconX,
} from '@tabler/icons-react'
import { useRef, type ComponentType } from 'react'
import type { PageRecord } from '../../storage/db'
import { pageUrl } from '../../storage/hooks'

interface PageViewerProps {
  pages: PageRecord[]
  index: number | null
  busyIds: ReadonlySet<string>
  onIndexChange: (index: number) => void
  onClose: () => void
  onEdit: (page: PageRecord) => void
  onRotate: (page: PageRecord, direction: 1 | -1) => void
  onDownload: (page: PageRecord, number: number) => void
  onDelete: (page: PageRecord) => void
}

/** Full-screen page preview with keyboard and swipe navigation. */
export function PageViewer(props: PageViewerProps) {
  const { pages, index } = props
  const page = index === null ? undefined : pages[index]
  const swipeStart = useRef<number | null>(null)

  const go = (delta: number) => {
    if (index === null) return
    const next = index + delta
    if (next >= 0 && next < pages.length) props.onIndexChange(next)
  }
  useHotkeys([
    ['ArrowLeft', () => go(-1)],
    ['ArrowRight', () => go(1)],
  ])

  return (
    <Modal
      opened={!!page}
      onClose={props.onClose}
      fullScreen
      withCloseButton={false}
      padding={0}
      transitionProps={{ transition: 'fade', duration: 160 }}
      classNames={{ content: 'bg-[#0b0c0f]', body: 'h-full p-0' }}
    >
      {page && index !== null && (
        <div className="flex h-dvh flex-col text-white">
          <header className="flex h-14 shrink-0 items-center gap-1 px-2 sm:px-4">
            <ViewerButton label="Đóng" icon={IconX} onClick={props.onClose} />
            <p className="ml-1 text-sm font-semibold tabular-nums">
              Trang {index + 1} <span className="text-white/50">/ {pages.length}</span>
            </p>
            <div className="flex-1" />
            <ViewerButton label="Cắt & lọc lại" icon={IconCrop} onClick={() => props.onEdit(page)} />
            <ViewerButton label="Xoay trái" icon={IconRotate} onClick={() => props.onRotate(page, -1)} />
            <ViewerButton label="Xoay phải" icon={IconRotateClockwise} onClick={() => props.onRotate(page, 1)} />
            <ViewerButton label="Tải ảnh" icon={IconDownload} onClick={() => props.onDownload(page, index + 1)} />
            <ViewerButton label="Xoá trang" icon={IconTrash} onClick={() => props.onDelete(page)} />
          </header>

          <div
            className="relative min-h-0 flex-1 touch-pan-y px-3 pb-3 sm:px-16"
            onPointerDown={(event) => {
              swipeStart.current = event.clientX
            }}
            onPointerUp={(event) => {
              if (swipeStart.current === null) return
              const dx = event.clientX - swipeStart.current
              swipeStart.current = null
              if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1)
            }}
          >
            <div className="relative size-full">
              <img
                key={page.id}
                src={pageUrl(page, 'image')}
                alt={`Trang ${index + 1}`}
                draggable={false}
                className="absolute inset-0 size-full animate-fade-in object-contain drop-shadow-[0_24px_48px_rgba(0,0,0,0.75)] select-none"
              />
            </div>
            {props.busyIds.has(page.id) && (
              <div className="absolute inset-0 grid place-items-center bg-black/40">
                <Loader color="white" />
              </div>
            )}
            {index > 0 && (
              <NavButton side="left" onClick={() => go(-1)} />
            )}
            {index < pages.length - 1 && <NavButton side="right" onClick={() => go(1)} />}
          </div>

          {pages.length > 1 && (
            <nav className="scrollbar-none flex shrink-0 justify-center-safe gap-2 overflow-x-auto px-4 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              {pages.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Trang ${i + 1}`}
                  aria-current={i === index}
                  onClick={() => props.onIndexChange(i)}
                  className={`h-14 w-11 shrink-0 overflow-hidden rounded-md border-2 bg-white/5 transition ${
                    i === index ? 'border-brand-4 opacity-100' : 'border-transparent opacity-50 hover:opacity-90'
                  }`}
                >
                  <img src={pageUrl(item, 'thumb')} alt="" className="size-full object-cover" draggable={false} />
                </button>
              ))}
            </nav>
          )}
        </div>
      )}
    </Modal>
  )
}

function ViewerButton(props: { label: string; icon: ComponentType<{ size?: number; stroke?: number }>; onClick: () => void }) {
  const Icon = props.icon
  return (
    <Tooltip label={props.label}>
      <ActionIcon
        size="xl"
        variant="subtle"
        color="gray"
        aria-label={props.label}
        onClick={props.onClick}
        className="text-white/85 hover:bg-white/10 hover:text-white"
      >
        <Icon size={20} stroke={1.7} />
      </ActionIcon>
    </Tooltip>
  )
}

function NavButton({ side, onClick }: { side: 'left' | 'right'; onClick: () => void }) {
  const Icon = side === 'left' ? IconChevronLeft : IconChevronRight
  return (
    <button
      type="button"
      aria-label={side === 'left' ? 'Trang trước' : 'Trang sau'}
      onClick={onClick}
      onPointerDown={(event) => event.stopPropagation()}
      className={`absolute top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white backdrop-blur transition hover:bg-white/20 sm:grid ${
        side === 'left' ? 'left-3' : 'right-3'
      }`}
    >
      <Icon size={22} />
    </button>
  )
}
