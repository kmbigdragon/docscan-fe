import { Loader, Progress } from '@mantine/core'
import { useSession } from '../state/session'

/** Blocking progress while photos are analysed or pages rendered. */
export function BusyOverlay() {
  const busy = useSession((state) => state.busy)
  if (!busy) return null

  const percent = busy.total ? Math.round((busy.done / busy.total) * 100) : 0
  return (
    <div
      role="alertdialog"
      aria-busy="true"
      aria-label={busy.label}
      className="fixed inset-0 z-[400] grid animate-fade-in place-items-center bg-black/55 p-6 backdrop-blur-sm"
    >
      <div className="w-full max-w-xs animate-rise rounded-2xl border border-line bg-surface p-6 text-center shadow-2xl">
        <Loader type="dots" size="md" className="mx-auto" />
        <p className="mt-4 font-semibold text-ink">{busy.label}</p>
        <p className="mt-1 text-xs text-muted">Xử lý trên thiết bị, không tải ảnh lên máy chủ</p>
        {busy.total > 1 && <Progress value={percent} size="sm" radius="xl" className="mt-5" animated />}
      </div>
    </div>
  )
}
