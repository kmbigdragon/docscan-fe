import { Button, Group, TextInput } from '@mantine/core'
import { useState } from 'react'

export function RenameForm(props: { initial: string; onCancel: () => void; onSubmit: (name: string) => void }) {
  const [name, setName] = useState(props.initial)
  const trimmed = name.trim()
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        if (trimmed) props.onSubmit(trimmed)
      }}
    >
      <TextInput
        data-autofocus
        value={name}
        onChange={(event) => setName(event.currentTarget.value)}
        onFocus={(event) => event.currentTarget.select()}
        maxLength={120}
        placeholder="Tên tài liệu"
        aria-label="Tên tài liệu"
      />
      <Group justify="flex-end" mt="lg" gap="sm">
        <Button variant="default" onClick={props.onCancel}>
          Huỷ
        </Button>
        <Button type="submit" disabled={!trimmed}>
          Lưu
        </Button>
      </Group>
    </form>
  )
}
