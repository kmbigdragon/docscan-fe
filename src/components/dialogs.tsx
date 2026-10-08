import { Text } from '@mantine/core'
import { modals } from '@mantine/modals'
import type { ReactNode } from 'react'
import { RenameForm } from './RenameForm'

export function confirmDanger(options: { title: string; message: ReactNode; confirm: string; onConfirm: () => void }) {
  modals.openConfirmModal({
    title: <span className="font-semibold">{options.title}</span>,
    children: (
      <Text size="sm" c="dimmed">
        {options.message}
      </Text>
    ),
    labels: { confirm: options.confirm, cancel: 'Huỷ' },
    confirmProps: { color: 'red' },
    onConfirm: options.onConfirm,
  })
}

export function promptRename(currentName: string, onRename: (name: string) => void) {
  const id = modals.open({
    title: <span className="font-semibold">Đổi tên tài liệu</span>,
    children: (
      <RenameForm
        initial={currentName}
        onCancel={() => modals.close(id)}
        onSubmit={(name) => {
          modals.close(id)
          if (name !== currentName) onRename(name)
        }}
      />
    ),
  })
}
