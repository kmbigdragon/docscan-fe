import { IconPhotoDown } from '@tabler/icons-react'

export function DropOverlay({ visible, label }: { visible: boolean; label: string }) {
  if (!visible) return null
  return (
    <div className="pointer-events-none fixed inset-0 z-[300] animate-fade-in bg-canvas/90 p-4 sm:p-8">
      <div className="grid h-full place-items-center rounded-xl border-2 border-dashed border-brand-5 bg-brand-5/8">
        <div className="text-center">
          <div className="mx-auto grid size-16 place-items-center rounded-lg bg-brand-6 text-white">
            <IconPhotoDown size={30} />
          </div>
          <p className="mt-4 text-lg font-semibold">{label}</p>
          <p className="mt-1 text-sm text-muted">Ảnh được xử lý ngay trên thiết bị</p>
        </div>
      </div>
    </div>
  )
}
