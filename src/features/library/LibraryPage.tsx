import { Button, FileButton, Menu, TextInput } from '@mantine/core'
import { useLocalStorage } from '@mantine/hooks'
import {
  IconArrowsSort,
  IconCamera,
  IconCheck,
  IconCircleCheckFilled,
  IconCpu,
  IconPhoto,
  IconPhotoUp,
  IconSearch,
  IconX,
} from '@tabler/icons-react'
import { useState } from 'react'
import { AppHeader } from '../../components/AppHeader'
import { DraftBanner } from '../../components/DraftBanner'
import { DropOverlay } from '../../components/DropOverlay'
import { useFileDrop } from '../../components/useFileDrop'
import { formatBytes } from '../../lib/format'
import type { DocumentSummary } from '../../storage/db'
import { useDocuments } from '../../storage/hooks'
import { importAndEdit, openCamera } from '../../state/actions'
import { DocumentCard } from './DocumentCard'
import { HeroIllustration } from './HeroIllustration'

type SortKey = 'updated' | 'created' | 'name'

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'updated', label: 'Mới cập nhật' },
  { value: 'created', label: 'Mới tạo' },
  { value: 'name', label: 'Tên (A → Z)' },
]

/** Case- and accent-insensitive form used for search ("hoa don" finds "Hoá đơn"). */
const searchable = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/gi, 'd').toLowerCase()

const importNew = (files: File[]) => void importAndEdit(files, { kind: 'new' })

export function LibraryPage() {
  const documents = useDocuments()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useLocalStorage<SortKey>({ key: 'docscan-app:sort', defaultValue: 'updated' })
  const dragging = useFileDrop(importNew)

  const needle = searchable(query.trim())
  const visible = (documents ?? [])
    .filter((doc) => !needle || searchable(doc.name).includes(needle))
    .sort((a, b) =>
      sort === 'name'
        ? a.name.localeCompare(b.name, 'vi', { numeric: true })
        : sort === 'created'
          ? b.createdAt - a.createdAt
          : b.updatedAt - a.updatedAt,
    )
  const totalPages = documents?.reduce((sum, doc) => sum + doc.pageCount, 0) ?? 0
  const totalBytes = documents?.reduce((sum, doc) => sum + doc.bytes, 0) ?? 0

  return (
    <div className="min-h-dvh animate-fade-in">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-4 pb-36 sm:px-6 sm:pb-20">
        <DraftBanner />
        <Hero compact={!!documents?.length} />

        <section aria-labelledby="documents-title">
          <div className="flex flex-wrap items-end gap-3">
            <div className="mr-auto">
              <h2 id="documents-title" className="text-xl font-bold tracking-tight">
                Tài liệu của bạn
              </h2>
              <p className="mt-0.5 text-sm text-muted">
                {documents
                  ? `${documents.length} tài liệu · ${totalPages} trang · ${formatBytes(totalBytes)}`
                  : 'Đang tải…'}
              </p>
            </div>
            {!!documents?.length && (
              <div className="flex w-full gap-2 sm:w-auto">
                <TextInput
                  value={query}
                  onChange={(event) => setQuery(event.currentTarget.value)}
                  placeholder="Tìm tài liệu"
                  aria-label="Tìm tài liệu"
                  radius="xl"
                  leftSection={<IconSearch size={16} />}
                  rightSection={
                    query && (
                      <button type="button" aria-label="Xoá tìm kiếm" onClick={() => setQuery('')} className="text-muted">
                        <IconX size={14} />
                      </button>
                    )
                  }
                  className="flex-1 sm:w-64"
                />
                <Menu width={180}>
                  <Menu.Target>
                    <Button variant="default" radius="xl" leftSection={<IconArrowsSort size={16} />} className="shrink-0">
                      <span className="hidden sm:inline">{SORTS.find((s) => s.value === sort)?.label}</span>
                      <span className="sm:hidden">Sắp xếp</span>
                    </Button>
                  </Menu.Target>
                  <Menu.Dropdown>
                    {SORTS.map((option) => (
                      <Menu.Item
                        key={option.value}
                        onClick={() => setSort(option.value)}
                        rightSection={sort === option.value ? <IconCheck size={14} /> : null}
                      >
                        {option.label}
                      </Menu.Item>
                    ))}
                  </Menu.Dropdown>
                </Menu>
              </div>
            )}
          </div>

          <div className="mt-6">
            {!documents ? (
              <GridSkeleton />
            ) : !documents.length ? (
              <EmptyLibrary />
            ) : visible.length ? (
              <DocumentGrid documents={visible} />
            ) : (
              <p className="rounded-2xl border border-dashed border-line py-16 text-center text-sm text-muted">
                Không có tài liệu nào khớp với “{query.trim()}”.
              </p>
            )}
          </div>
        </section>
      </main>

      <MobileScanBar />
      <DropOverlay visible={dragging} label="Thả ảnh để bắt đầu quét" />
    </div>
  )
}

function Hero({ compact }: { compact: boolean }) {
  return (
    <section className={`grid items-center gap-10 lg:grid-cols-[1.15fr_1fr] ${compact ? 'py-8 sm:py-12' : 'py-10 sm:py-16'}`}>
      <div className="animate-rise">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-2/70 bg-brand-0 px-3 py-1 text-xs font-semibold text-brand-7 dark:border-brand-8/60 dark:bg-brand-9/30 dark:text-brand-2">
          <IconCpu size={14} />
          C++ · OpenCV · WebAssembly
        </span>
        <h1 className="mt-5 text-[2rem] leading-[1.15] font-bold tracking-tight text-balance sm:text-5xl sm:leading-[1.1]">
          Quét tài liệu{' '}
          <span className="bg-linear-to-r from-brand-5 via-brand-6 to-violet-500 bg-clip-text text-transparent">
            sắc nét
          </span>{' '}
          ngay trên trình duyệt
        </h1>
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted sm:text-base">
          Tự nhận diện viền, nắn phẳng phối cảnh và làm rõ chữ trong tích tắc. Ảnh của bạn không bao giờ rời khỏi
          thiết bị.
        </p>
        <div className="mt-7 hidden flex-wrap gap-3 sm:flex">
          <Button
            size="lg"
            leftSection={<IconCamera size={20} />}
            onClick={() => openCamera({ kind: 'new' })}
            className="shadow-lg shadow-brand-6/25"
          >
            Chụp tài liệu
          </Button>
          <FileButton multiple accept="image/*" onChange={importNew}>
            {(props) => (
              <Button size="lg" variant="default" leftSection={<IconPhotoUp size={20} />} {...props}>
                Chọn ảnh
              </Button>
            )}
          </FileButton>
        </div>
        <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
          {['Tự bắt viền', 'Nắn phối cảnh', '4 bộ lọc scan', 'Xuất PDF'].map((feature) => (
            <li key={feature} className="flex items-center gap-1.5">
              <IconCircleCheckFilled size={16} className="text-emerald-500" />
              {feature}
            </li>
          ))}
        </ul>
        <p className="mt-5 hidden text-xs text-muted sm:block">
          Mẹo: kéo thả hoặc dán (<kbd className="rounded border border-line bg-surface px-1 font-sans">Ctrl</kbd>+
          <kbd className="rounded border border-line bg-surface px-1 font-sans">V</kbd>) ảnh vào bất kỳ đâu trên trang.
        </p>
      </div>
      <HeroIllustration />
    </section>
  )
}

function DocumentGrid({ documents }: { documents: DocumentSummary[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 sm:gap-x-6 md:grid-cols-4 lg:grid-cols-5">
      {documents.map((doc, index) => (
        <DocumentCard key={doc.id} doc={doc} index={index} />
      ))}
    </div>
  )
}

function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 sm:gap-x-6 md:grid-cols-4 lg:grid-cols-5">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="animate-pulse">
          <div className="aspect-3/4 rounded-xl bg-surface-2" />
          <div className="mt-3 h-3.5 w-3/4 rounded bg-surface-2" />
          <div className="mt-2 h-3 w-1/2 rounded bg-surface-2" />
        </div>
      ))}
    </div>
  )
}

function EmptyLibrary() {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-dashed border-line bg-surface/60 px-6 py-14 text-center">
      <div className="relative mx-auto h-24 w-20">
        <div className="absolute inset-0 -rotate-12 rounded-lg border border-line bg-surface-2" />
        <div className="absolute inset-0 rotate-6 rounded-lg border border-line bg-surface shadow-sm" />
        <div className="absolute inset-0 grid place-items-center rounded-lg border border-line bg-surface shadow-md">
          <IconPhoto size={28} stroke={1.4} className="text-brand-5" />
        </div>
      </div>
      <h3 className="mt-6 text-lg font-semibold">Chưa có tài liệu nào</h3>
      <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted">
        Chụp bằng camera hoặc chọn ảnh có sẵn. Bản quét được lưu ngay trong trình duyệt để bạn mở lại lần sau.
      </p>
      {/* Phones use the floating scan bar instead. */}
      <div className="mt-6 flex flex-wrap justify-center gap-3 max-sm:hidden">
        <Button leftSection={<IconCamera size={18} />} onClick={() => openCamera({ kind: 'new' })}>
          Chụp tài liệu
        </Button>
        <FileButton multiple accept="image/*" onChange={importNew}>
          {(props) => (
            <Button variant="default" leftSection={<IconPhotoUp size={18} />} {...props}>
              Chọn ảnh
            </Button>
          )}
        </FileButton>
      </div>
    </div>
  )
}

/** Thumb-reachable scan actions on phones. */
function MobileScanBar() {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center pb-[max(1rem,env(safe-area-inset-bottom))] sm:hidden">
      <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-line bg-surface/90 p-1.5 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.35)] backdrop-blur-xl">
        <FileButton multiple accept="image/*" onChange={importNew}>
          {(props) => (
            <button
              type="button"
              aria-label="Chọn ảnh"
              className="grid size-12 place-items-center rounded-full text-ink transition active:scale-95 active:bg-surface-2"
              {...props}
            >
              <IconPhotoUp size={22} />
            </button>
          )}
        </FileButton>
        <button
          type="button"
          onClick={() => openCamera({ kind: 'new' })}
          className="flex h-12 items-center gap-2 rounded-full bg-brand-6 px-7 font-semibold text-white shadow-lg shadow-brand-6/35 transition active:scale-95"
        >
          <IconCamera size={20} />
          Quét
        </button>
      </div>
    </div>
  )
}
