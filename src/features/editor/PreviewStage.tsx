import { Loader } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
import type { Draft } from '../../state/session'
import { useObjectUrl } from '../../storage/hooks'
import { useScanPreview } from './usePreview'

/** The flattened, filtered page. */
export function PreviewStage({ draft }: { draft: Draft }) {
  const preview = useScanPreview(draft)
  const url = useObjectUrl(preview.value)

  return (
    <div className="absolute inset-0 p-5 sm:p-10">
      {url && (
        <div className="relative size-full">
          <img
            src={url}
            alt="Bản quét xem trước"
            draggable={false}
            className={`absolute inset-0 size-full object-contain drop-shadow-[0_24px_40px_rgba(0,0,0,0.8)] transition duration-200 ${
              preview.loading ? 'scale-[0.99] opacity-60' : 'animate-fade-in'
            }`}
          />
        </div>
      )}
      {preview.loading && (
        <div className="absolute inset-0 grid place-items-center">
          <div className="flex items-center gap-3 rounded-full bg-black/70 px-4 py-2 text-sm backdrop-blur">
            <Loader size="xs" color="white" />
            Đang xử lý…
          </div>
        </div>
      )}
      {preview.error && (
        <p className="absolute top-4 flex items-center gap-2 rounded-full bg-red-500/90 px-4 py-2 text-sm">
          <IconAlertTriangle size={16} /> {preview.error}
        </p>
      )}
    </div>
  )
}
