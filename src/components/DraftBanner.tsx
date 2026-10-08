import { Button } from '@mantine/core'
import { IconPhotoEdit } from '@tabler/icons-react'
import { navigate } from '../state/router'
import { clearSession, useSession } from '../state/session'
import { confirmDanger } from './dialogs'

/** Reminds the user of photos captured or imported but not saved yet. */
export function DraftBanner() {
  const count = useSession((state) => state.drafts.length)
  const busy = useSession((state) => state.busy)
  if (!count || busy) return null

  return (
    <div className="mt-6 flex animate-rise flex-wrap items-center gap-3 rounded-2xl border border-brand-2 bg-brand-0 p-3 pr-4 sm:flex-nowrap dark:border-brand-8/50 dark:bg-brand-9/20">
      <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-6 text-white shadow-md shadow-brand-6/30">
        <IconPhotoEdit size={22} />
      </div>
      <div className="mr-auto min-w-0">
        <p className="font-semibold">Bạn có {count} ảnh chưa lưu</p>
        <p className="text-sm text-muted">Tiếp tục chỉnh sửa và lưu vào thư viện.</p>
      </div>
      <div className="flex gap-2 max-sm:w-full max-sm:justify-end">
        <Button
          variant="subtle"
          color="gray"
          onClick={() =>
            confirmDanger({
              title: 'Bỏ các ảnh chưa lưu?',
              message: `${count} ảnh sẽ bị xoá khỏi phiên quét hiện tại.`,
              confirm: 'Bỏ ảnh',
              onConfirm: clearSession,
            })
          }
        >
          Bỏ
        </Button>
        <Button onClick={() => navigate('/edit')}>Tiếp tục</Button>
      </div>
    </div>
  )
}
