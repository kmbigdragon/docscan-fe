import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { ActionIcon, Button, Menu } from '@mantine/core'
import { useFileDialog } from '@mantine/hooks'
import {
  IconArrowLeft,
  IconCamera,
  IconChevronRight,
  IconDots,
  IconFileTypePdf,
  IconFileZip,
  IconPencil,
  IconPhotoUp,
  IconPlus,
  IconShare,
  IconTrash,
} from '@tabler/icons-react'
import { useState } from 'react'
import { AppHeader } from '../../components/AppHeader'
import { confirmDanger } from '../../components/dialogs'
import { DraftBanner } from '../../components/DraftBanner'
import { DropOverlay } from '../../components/DropOverlay'
import { useFileDrop } from '../../components/useFileDrop'
import { canShareFiles } from '../../lib/download'
import { formatBytes, formatRelative } from '../../lib/format'
import { deleteDocument, deletePage, renameDocument, reorderPages, type PageRecord } from '../../storage/db'
import { useDocument } from '../../storage/hooks'
import {
  attempt,
  downloadPage,
  editPage,
  exportImages,
  exportPdf,
  importAndEdit,
  notifyError,
  openCamera,
  updatePageParams,
} from '../../state/actions'
import { goBack, navigate } from '../../state/router'
import type { Rotation } from '../../types'
import { PageTile } from './PageTile'
import { PageViewer } from './PageViewer'

export function DocumentPage({ id }: { id: string }) {
  const data = useDocument(id)
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set())
  // Order shown right after a drag, until the database reports the saved order.
  const [pendingOrder, setPendingOrder] = useState<{ base: number; ids: string[] } | null>(null)

  const target = { kind: 'append', docId: id } as const
  const dragging = useFileDrop((files) => void importAndEdit(files, target))
  const fileDialog = useFileDialog({
    multiple: true,
    accept: 'image/*',
    resetOnOpen: true,
    onChange: (files) => void importAndEdit([...(files ?? [])], target),
  })
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  if (data === undefined) return <DocumentSkeleton />
  if (data === null) return <DocumentMissing />

  const { doc } = data
  const order = pendingOrder?.base === doc.updatedAt ? pendingOrder.ids : doc.pageIds
  const byId = new Map(data.pages.map((page) => [page.id, page]))
  const pages = order.flatMap((pageId) => byId.get(pageId) ?? [])
  const bytes = data.pages.reduce((sum, page) => sum + page.image.size + page.source.size, 0)

  const setBusy = (pageId: string, busy: boolean) =>
    setBusyIds((current) => {
      const next = new Set(current)
      if (busy) next.add(pageId)
      else next.delete(pageId)
      return next
    })

  const rotate = (page: PageRecord, direction: 1 | -1) => {
    if (busyIds.has(page.id)) return
    setBusy(page.id, true)
    const rotation = ((page.params.rotation + direction * 90 + 360) % 360) as Rotation
    updatePageParams(page, { rotation })
      .catch((error: unknown) => notifyError('Không xoay được trang', error))
      .finally(() => setBusy(page.id, false))
  }

  const removePage = (page: PageRecord) =>
    confirmDanger({
      title: 'Xoá trang này?',
      message: pages.length === 1 ? 'Đây là trang cuối cùng: tài liệu cũng sẽ bị xoá.' : 'Trang sẽ bị xoá vĩnh viễn.',
      confirm: 'Xoá trang',
      onConfirm: () =>
        attempt('Không xoá được trang', async () => {
          const index = pages.indexOf(page)
          if (await deletePage(page.id)) {
            navigate('/', { replace: true })
          } else if (viewerIndex !== null) {
            setViewerIndex(Math.min(index, pages.length - 2))
          }
        }),
    })

  const removeDocument = () =>
    confirmDanger({
      title: 'Xoá tài liệu?',
      message: `“${doc.name}” và ${pages.length} trang sẽ bị xoá vĩnh viễn.`,
      confirm: 'Xoá tài liệu',
      onConfirm: () =>
        attempt('Không xoá được tài liệu', async () => {
          await deleteDocument(id)
          navigate('/', { replace: true })
        }),
    })

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return
    const ids = arrayMove(order, order.indexOf(String(active.id)), order.indexOf(String(over.id)))
    setPendingOrder({ base: doc.updatedAt, ids })
    attempt('Không lưu được thứ tự trang', () => reorderPages(id, ids))
  }

  return (
    <div className="min-h-dvh animate-fade-in">
      <AppHeader>
        <nav className="flex min-w-0 items-center gap-1 text-sm" aria-label="Điều hướng">
          <ActionIcon size="lg" aria-label="Quay lại thư viện" onClick={() => goBack('/')}>
            <IconArrowLeft size={20} />
          </ActionIcon>
          <a href="#/" className="hidden font-medium text-muted hover:text-ink sm:inline">
            Thư viện
          </a>
          <IconChevronRight size={14} className="hidden shrink-0 text-muted sm:block" />
          <span className="truncate font-semibold">{doc.name}</span>
        </nav>
      </AppHeader>

      <main className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <DraftBanner />

        <div className="flex flex-wrap items-end gap-4 py-7">
          <div className="min-w-0 flex-1">
            <EditableTitle value={doc.name} onSave={(name) => attempt('Không đổi được tên', () => renameDocument(id, name))} />
            <p className="mt-1 text-sm text-muted">
              {pages.length} trang · {formatBytes(bytes)} · cập nhật {formatRelative(doc.updatedAt)}
            </p>
          </div>

          <div className="flex gap-2 max-sm:w-full">
            <Menu width={220} position="bottom-start">
              <Menu.Target>
                <Button variant="default" leftSection={<IconPlus size={18} />} className="max-sm:flex-1">
                  Thêm trang
                </Button>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item leftSection={<IconCamera size={16} />} onClick={() => openCamera(target)}>
                  Chụp bằng camera
                </Menu.Item>
                <Menu.Item leftSection={<IconPhotoUp size={16} />} onClick={fileDialog.open}>
                  Chọn ảnh từ thiết bị
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
            <Button
              leftSection={<IconFileTypePdf size={18} />}
              onClick={() => attempt('Không xuất được PDF', () => exportPdf(id))}
              className="shadow-md shadow-brand-6/20 max-sm:flex-1"
            >
              Xuất PDF
            </Button>
            <Menu width={220}>
              <Menu.Target>
                <ActionIcon variant="default" size={36} aria-label="Thêm tuỳ chọn">
                  <IconDots size={18} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                {canShareFiles() && (
                  <Menu.Item
                    leftSection={<IconShare size={16} />}
                    onClick={() => attempt('Không chia sẻ được', () => exportPdf(id, 'share'))}
                  >
                    Chia sẻ PDF
                  </Menu.Item>
                )}
                <Menu.Item
                  leftSection={<IconFileZip size={16} />}
                  onClick={() => attempt('Không tải được ảnh', () => exportImages(id))}
                >
                  {pages.length > 1 ? 'Tải tất cả ảnh (.zip)' : 'Tải ảnh (.jpg)'}
                </Menu.Item>
                <Menu.Divider />
                <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={removeDocument}>
                  Xoá tài liệu
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </div>
        </div>

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={order} strategy={rectSortingStrategy}>
            <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 sm:gap-x-6 md:grid-cols-4 lg:grid-cols-5">
              {pages.map((page, index) => (
                <PageTile
                  key={page.id}
                  page={page}
                  number={index + 1}
                  busy={busyIds.has(page.id)}
                  actions={{
                    open: () => setViewerIndex(index),
                    edit: () => editPage(page),
                    rotate: (direction) => rotate(page, direction),
                    remove: () => removePage(page),
                  }}
                />
              ))}
              <AddPageTile onCamera={() => openCamera(target)} onImport={fileDialog.open} />
            </div>
          </SortableContext>
        </DndContext>

        {pages.length > 1 && (
          <p className="mt-8 text-center text-xs text-muted">
            Kéo thả để sắp xếp trang (trên điện thoại: chạm giữ rồi kéo).
          </p>
        )}
      </main>

      <PageViewer
        pages={pages}
        index={viewerIndex}
        busyIds={busyIds}
        onIndexChange={setViewerIndex}
        onClose={() => setViewerIndex(null)}
        onEdit={editPage}
        onRotate={rotate}
        onDownload={(page, number) => downloadPage(page, doc.name, number)}
        onDelete={removePage}
      />
      <DropOverlay visible={dragging} label="Thả ảnh để thêm trang" />
    </div>
  )
}

function AddPageTile({ onCamera, onImport }: { onCamera: () => void; onImport: () => void }) {
  return (
    <div>
      <div className="flex aspect-3/4 flex-col overflow-hidden rounded-xl border-2 border-dashed border-line text-muted">
        <button
          type="button"
          onClick={onCamera}
          className="flex flex-1 flex-col items-center justify-center gap-2 text-sm font-medium transition hover:bg-brand-5/8 hover:text-brand-6"
        >
          <IconCamera size={26} stroke={1.5} />
          Chụp thêm
        </button>
        <div className="mx-4 border-t border-dashed border-line" />
        <button
          type="button"
          onClick={onImport}
          className="flex flex-1 flex-col items-center justify-center gap-2 text-sm font-medium transition hover:bg-brand-5/8 hover:text-brand-6"
        >
          <IconPhotoUp size={26} stroke={1.5} />
          Chọn ảnh
        </button>
      </div>
    </div>
  )
}

function EditableTitle({ value, onSave }: { value: string; onSave: (name: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)

  const commit = () => {
    const name = draft?.trim()
    setDraft(null)
    if (name && name !== value) onSave(name)
  }

  if (draft !== null) {
    return (
      <input
        autoFocus
        value={draft}
        maxLength={120}
        aria-label="Tên tài liệu"
        onChange={(event) => setDraft(event.currentTarget.value)}
        onFocus={(event) => event.currentTarget.select()}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') commit()
          if (event.key === 'Escape') setDraft(null)
        }}
        className="-mx-2 w-full rounded-lg border border-brand-5 bg-surface px-2 py-0.5 text-2xl font-bold tracking-tight ring-4 ring-brand-5/15 outline-none sm:text-3xl"
      />
    )
  }
  return (
    <button
      type="button"
      onClick={() => setDraft(value)}
      title="Đổi tên"
      className="group/title -mx-2 flex max-w-full items-center gap-2 rounded-lg px-2 py-0.5 text-left transition hover:bg-surface-2"
    >
      <h1 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">{value}</h1>
      <IconPencil size={18} className="shrink-0 text-muted opacity-0 transition group-hover/title:opacity-100 [@media(hover:none)]:opacity-100" />
    </button>
  )
}

function DocumentSkeleton() {
  return (
    <div className="min-h-dvh">
      <AppHeader />
      <main className="mx-auto max-w-6xl animate-pulse px-4 py-8 sm:px-6">
        <div className="h-8 w-64 rounded-lg bg-surface-2" />
        <div className="mt-3 h-4 w-40 rounded bg-surface-2" />
        <div className="mt-10 grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="aspect-3/4 rounded-xl bg-surface-2" />
          ))}
        </div>
      </main>
    </div>
  )
}

function DocumentMissing() {
  return (
    <div className="min-h-dvh">
      <AppHeader />
      <main className="mx-auto grid max-w-md place-items-center px-6 py-24 text-center">
        <p className="text-5xl">🗂️</p>
        <h1 className="mt-4 text-xl font-bold">Không tìm thấy tài liệu</h1>
        <p className="mt-2 text-sm text-muted">Tài liệu có thể đã bị xoá, hoặc được lưu trên một trình duyệt khác.</p>
        <Button className="mt-6" onClick={() => navigate('/', { replace: true })}>
          Về thư viện
        </Button>
      </main>
    </div>
  )
}
