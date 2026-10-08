import type { ComponentType, ReactNode } from 'react'

// Controls for the editor's always-dark surface (Mantine follows the app's light/dark scheme).

type Icon = ComponentType<{ size?: number; stroke?: number }>

export function ToolButton(props: { icon: Icon; label: string; onClick: () => void; disabled?: boolean; active?: boolean }) {
  const Icon = props.icon
  return (
    <button
      type="button"
      onClick={props.onClick}
      disabled={props.disabled}
      className={`flex min-w-18 flex-1 flex-col items-center gap-1.5 rounded-xl px-2 py-2.5 text-[11px] font-medium transition disabled:opacity-35 lg:flex-row lg:gap-2.5 lg:px-3 lg:text-[13px] ${
        props.active ? 'bg-brand-6/20 text-brand-2' : 'text-white/80 hover:bg-white/7 hover:text-white'
      }`}
    >
      <Icon size={20} stroke={1.7} />
      {props.label}
    </button>
  )
}

export function Chip(props: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={props.selected}
      onClick={props.onClick}
      className={`shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition ${
        props.selected
          ? 'border-brand-4 bg-brand-6 text-white shadow-[0_4px_14px_-4px_rgba(83,89,245,0.7)]'
          : 'border-white/12 text-white/75 hover:border-white/25 hover:text-white'
      }`}
    >
      {props.children}
    </button>
  )
}

export function Tabs<T extends string>(props: { value: T; onChange: (value: T) => void; items: { value: T; label: string; icon: Icon }[] }) {
  return (
    <div role="tablist" className="flex rounded-xl bg-white/6 p-1">
      {props.items.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="tab"
          aria-selected={props.value === value}
          onClick={() => props.onChange(value)}
          className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition ${
            props.value === value ? 'bg-white text-neutral-900 shadow' : 'text-white/65 hover:text-white'
          }`}
        >
          <Icon size={17} stroke={1.8} />
          {label}
        </button>
      ))}
    </div>
  )
}

export function PanelLabel({ children }: { children: ReactNode }) {
  return <p className="mb-2 text-[11px] font-semibold tracking-wider text-white/45 uppercase">{children}</p>
}
