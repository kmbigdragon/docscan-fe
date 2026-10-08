import { Tooltip } from '@mantine/core'
import { useFileDialog, useHotkeys } from '@mantine/hooks'
import { notifications } from '@mantine/notifications'
import { IconArrowRight, IconCheck, IconCrop, IconPalette, IconX } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { confirmDanger } from '../../components/dialogs'
import { isValidQuad } from '../../lib/geometry'
import { addImages, notifyError, saveSession } from '../../state/actions'
import { documentPath, goBack, navigate } from '../../state/router'
import { clearSession, setActiveDraft, updateDraft, useSession, type SessionTarget } from '../../state/session'
import { Tabs } from './controls'
import { CropStage } from './CropStage'
import { DraftStrip } from './DraftStrip'
import { CropTools, FilterTools } from './EditorTools'
import { PreviewStage } from './PreviewStage'

type Mode = 'crop' | 'filter'

const TITLES: Record<SessionTarget['kind'], string> = {
  new: 'Bản quét mới',
  append: 'Thêm trang vào tài liệu',
  replace: 'Chỉnh sửa trang',
}

const exitPath = (target: SessionTarget) => (target.kind === 'new' ? '/' : documentPath(target.docId))

export function EditorPage() {
  const drafts = useSession((state) => state.drafts)
  const activeId = useSession((state) => state.activeId)
  const target = useSession((state) => state.target)
  const busy = useSession((state) => state.busy)
  const [mode, setMode] = useState<Mode>('crop')

  const draft = drafts.find((item) => item.id === activeId) ?? drafts[0]
  const index = draft ? drafts.indexOf(draft) : -1
  const canAdd = target.kind !== 'replace'
  const allValid = drafts.every((item) => isValidQuad(item.params.corners))

  const fileDialog = useFileDialog({
    multiple: true,
    accept: 'image/*',
    resetOnOpen: true,
    onChange: (files) => {
      const before = useSession.getState().drafts.length
      void addImages([...(files ?? [])]).then((added) => {
        if (added) setActiveDraft(useSession.getState().drafts[before].id)
      })
    },
  })

  // Opened without photos, e.g. after a reload (drafts live in memory only): leave the editor.
  // Only checked on mount: saving and cancelling empty the session and navigate themselves.
  useEffect(() => {
    const session = useSession.getState()
    if (!session.drafts.length) navigate(exitPath(session.target), { replace: true })
  }, [])

  const save = async () => {
    if (!allValid || busy) return
    try {
      const count = drafts.length
      const docId = await saveSession()
      notifications.show({
        color: 'teal',
        icon: <IconCheck size={18} />,
        message: target.kind === 'replace' ? 'Đã cập nhật trang' : `Đã lưu ${count} trang vào thiết bị`,
      })
      if (target.kind === 'new') navigate(documentPath(docId), { replace: true })
      else goBack(documentPath(docId))
    } catch (error) {
      notifyError('Không lưu được bản quét', error)
    }
  }

  const leave = () => {
    clearSession()
    goBack(exitPath(target))
  }

  const cancel = () => {
    if (target.kind === 'replace') return leave()
    confirmDanger({
      title: 'Huỷ bản quét?',
      message: `${drafts.length} ảnh chưa lưu sẽ bị bỏ.`,
      confirm: 'Bỏ ảnh',
      onConfirm: leave,
    })
  }

  const next = () => {
    if (mode === 'crop') return setMode('filter')
    if (index < drafts.length - 1) {
      setActiveDraft(drafts[index + 1].id)
      setMode('crop')
    } else {
      void save()
    }
  }

  useHotkeys([['mod+S', () => void save()]])

  if (!draft) return null
  const valid = isValidQuad(draft.params.corners)
  const isLast = index === drafts.length - 1
  const nextLabel = mode === 'crop' ? 'Tiếp: chọn bộ lọc' : isLast ? `Lưu ${drafts.length > 1 ? `${drafts.length} trang` : ''}` : 'Ảnh tiếp theo'

  return (
    <div className="fixed inset-0 z-40 flex animate-fade-in flex-col bg-[#0b0c0f] text-white">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-white/6 px-2 pt-[env(safe-area-inset-top)] sm:px-4">
        <Tooltip label="Huỷ">
          <button
            type="button"
            aria-label="Huỷ"
            onClick={cancel}
            className="grid size-10 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            <IconX size={22} />
          </button>
        </Tooltip>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{TITLES[target.kind]}</p>
          <p className="truncate text-xs text-white/50">
            {drafts.length > 1 ? `Ảnh ${index + 1} / ${drafts.length} · ` : ''}
            {mode === 'crop' ? 'Kéo góc hoặc cạnh để khớp mép tài liệu' : 'Chọn bộ lọc và hướng trang'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void save()}
          disabled={!allValid || !!busy}
          className="flex h-10 items-center gap-2 rounded-full bg-brand-6 px-5 text-sm font-semibold shadow-[0_6px_20px_-6px_rgba(83,89,245,0.8)] transition hover:bg-brand-5 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <IconCheck size={18} stroke={2.5} />
          Lưu{drafts.length > 1 ? ` (${drafts.length})` : ''}
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <main className="bg-dots relative min-h-0 flex-1 [--app-ink:#fff]">
          {mode === 'crop' ? (
            <CropStage key={draft.id} draft={draft} onChange={(corners) => updateDraft(draft.id, { params: { corners } })} />
          ) : (
            <PreviewStage draft={draft} />
          )}
        </main>

        <aside className="flex shrink-0 flex-col gap-4 border-t border-white/6 bg-[#111318] p-3 sm:p-4 lg:w-85 lg:gap-6 lg:overflow-y-auto lg:border-t-0 lg:border-l lg:p-5">
          <Tabs<Mode>
            value={mode}
            onChange={setMode}
            items={[
              { value: 'crop', label: 'Cắt viền', icon: IconCrop },
              { value: 'filter', label: 'Bộ lọc', icon: IconPalette },
            ]}
          />
          {mode === 'crop' ? <CropTools draft={draft} /> : <FilterTools draft={draft} />}
          <button
            type="button"
            onClick={next}
            disabled={mode === 'crop' ? !valid : !allValid && isLast}
            className="mt-auto hidden h-11 items-center justify-center gap-2 rounded-xl bg-white text-sm font-semibold text-neutral-900 transition hover:bg-white/90 disabled:opacity-40 lg:flex"
          >
            {nextLabel}
            <IconArrowRight size={18} />
          </button>
        </aside>
      </div>

      {(drafts.length > 1 || canAdd) && (
        <DraftStrip
          drafts={drafts}
          activeId={draft.id}
          onAddCamera={canAdd ? () => navigate('/camera?return=edit') : undefined}
          onAddFiles={canAdd ? fileDialog.open : undefined}
        />
      )}
    </div>
  )
}
