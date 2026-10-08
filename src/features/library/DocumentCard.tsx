import { ActionIcon, Menu } from '@mantine/core'
import {
  IconDots,
  IconExternalLink,
  IconFileTypePdf,
  IconFiles,
  IconFileText,
  IconFileZip,
  IconPencil,
  IconTrash,
} from '@tabler/icons-react'
import { confirmDanger, promptRename } from '../../components/dialogs'
import { formatBytes, formatRelative } from '../../lib/format'
import { deleteDocument, renameDocument, type DocumentSummary } from '../../storage/db'
import { pageUrl } from '../../storage/hooks'
import { attempt, exportImages, exportPdf } from '../../state/actions'
import { documentPath, navigate } from '../../state/router'

export function DocumentCard({ doc, index }: { doc: DocumentSummary; index: number }) {
  return (
    <article className="group relative animate-rise" style={{ animationDelay: `${Math.min(index, 12) * 35}ms` }}>
      <button
        type="button"
        onClick={() => navigate(documentPath(doc.id))}
        className="block w-full rounded-2xl text-left outline-offset-4"
      >
        <div className="relative aspect-3/4">
          {doc.pageCount > 1 && (
            <div className="absolute inset-0 translate-x-1.25 translate-y-1.25 rotate-[2.5deg] rounded-xl border border-line bg-surface shadow-sm transition-transform duration-300 group-hover:translate-x-2 group-hover:rotate-[4deg]" />
          )}
          <div className="relative h-full overflow-hidden rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.04),0_10px_24px_-14px_rgba(0,0,0,0.25)] transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_22px_40px_-18px_rgba(30,30,90,0.4)]">
            {doc.cover ? (
              <img
                src={pageUrl(doc.cover, 'thumb')}
                alt=""
                loading="lazy"
                draggable={false}
                className={
                  // Landscape pages are shown whole instead of cropped to the portrait card.
                  doc.cover.width > doc.cover.height
                    ? 'bg-dots size-full bg-surface-2 object-contain p-2'
                    : 'size-full object-cover object-top'
                }
              />
            ) : (
              <div className="grid size-full place-items-center text-muted">
                <IconFileText size={32} stroke={1.4} />
              </div>
            )}
          </div>
          <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
            <IconFiles size={12} />
            {doc.pageCount}
          </span>
        </div>
        <h3 className="mt-3 truncate text-sm font-semibold" title={doc.name}>
          {doc.name}
        </h3>
        <p className="mt-0.5 truncate text-xs text-muted">
          {formatRelative(doc.updatedAt)} · {formatBytes(doc.bytes)}
        </p>
      </button>

      <Menu width={210}>
        <Menu.Target>
          <ActionIcon
            variant="white"
            color="dark"
            size="md"
            aria-label={`Tuỳ chọn cho ${doc.name}`}
            className="absolute top-2 right-2 opacity-0 shadow-md transition group-hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 data-expanded:opacity-100 [@media(hover:none)]:opacity-100"
          >
            <IconDots size={16} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item leftSection={<IconExternalLink size={16} />} onClick={() => navigate(documentPath(doc.id))}>
            Mở
          </Menu.Item>
          <Menu.Item
            leftSection={<IconPencil size={16} />}
            onClick={() => promptRename(doc.name, (name) => attempt('Không đổi được tên', () => renameDocument(doc.id, name)))}
          >
            Đổi tên
          </Menu.Item>
          <Menu.Divider />
          <Menu.Item
            leftSection={<IconFileTypePdf size={16} />}
            onClick={() => attempt('Không xuất được PDF', () => exportPdf(doc.id))}
          >
            Xuất PDF
          </Menu.Item>
          <Menu.Item
            leftSection={<IconFileZip size={16} />}
            onClick={() => attempt('Không tải được ảnh', () => exportImages(doc.id))}
          >
            {doc.pageCount > 1 ? 'Tải ảnh (.zip)' : 'Tải ảnh (.jpg)'}
          </Menu.Item>
          <Menu.Divider />
          <Menu.Item
            color="red"
            leftSection={<IconTrash size={16} />}
            onClick={() =>
              confirmDanger({
                title: 'Xoá tài liệu?',
                message: `“${doc.name}” và ${doc.pageCount} trang sẽ bị xoá vĩnh viễn.`,
                confirm: 'Xoá',
                onConfirm: () => attempt('Không xoá được tài liệu', () => deleteDocument(doc.id)),
              })
            }
          >
            Xoá
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </article>
  )
}
