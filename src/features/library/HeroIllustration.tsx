import { IconCheck } from '@tabler/icons-react'

const TEXT_LINES = [100, 94, 97, 86, 92, 58]
const MORE_LINES = [96, 90, 74]
const BRACKETS = [
  '-top-2.5 -left-2.5 border-t-[3px] border-l-[3px] rounded-tl-xl',
  '-top-2.5 -right-2.5 border-t-[3px] border-r-[3px] rounded-tr-xl',
  '-bottom-2.5 -right-2.5 border-b-[3px] border-r-[3px] rounded-br-xl',
  '-bottom-2.5 -left-2.5 border-b-[3px] border-l-[3px] rounded-bl-xl',
]

/** Decorative: a page being scanned, with detected corners and a sweeping scan line. */
export function HeroIllustration() {
  return (
    <div className="relative mx-auto hidden aspect-5/4 w-full max-w-[460px] lg:block" aria-hidden>
      <div className="absolute inset-0 rounded-[32px] bg-linear-to-br from-brand-1 via-brand-0 to-surface-2 dark:from-brand-9/60 dark:via-surface-2 dark:to-surface" />
      <div className="bg-dots absolute inset-0 rounded-[32px] opacity-70" />

      <div className="absolute top-1/2 left-1/2 aspect-210/297 h-[80%] -translate-x-1/2 -translate-y-1/2 -rotate-6">
        <div className="relative size-full overflow-hidden rounded-md bg-white p-[9%] shadow-[0_32px_60px_-22px_rgba(20,20,70,0.55)]">
          <div className="h-2.5 w-2/3 rounded bg-neutral-800/85" />
          <div className="mt-2 h-1.5 w-1/3 rounded bg-neutral-300" />
          <div className="mt-5 space-y-1.5">
            {TEXT_LINES.map((width, i) => (
              <div key={i} style={{ width: `${width}%` }} className="h-1.5 rounded bg-neutral-200" />
            ))}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-1.5">
            <div className="col-span-2 h-14 rounded bg-brand-1" />
            <div className="h-14 rounded bg-amber-100" />
          </div>
          <div className="mt-4 space-y-1.5">
            {MORE_LINES.map((width, i) => (
              <div key={i} style={{ width: `${width}%` }} className="h-1.5 rounded bg-neutral-200" />
            ))}
          </div>
          <div className="absolute inset-x-0 h-0.5 animate-scan-line bg-brand-5 shadow-[0_0_16px_4px_rgba(97,105,250,0.5)]" />
        </div>
        {BRACKETS.map((position) => (
          <span key={position} className={`absolute size-8 border-brand-5 ${position}`} />
        ))}
      </div>

      <div className="absolute bottom-7 -left-5 flex animate-rise items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold shadow-xl [animation-delay:250ms]">
        <span className="grid size-6 place-items-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <IconCheck size={14} stroke={3} />
        </span>
        Đã nhận diện viền · 96%
      </div>

      <div className="absolute top-8 -right-4 animate-rise rounded-xl border border-line bg-surface p-2 shadow-xl [animation-delay:450ms]">
        <div className="flex gap-1.5">
          {[
            { label: 'Màu nét', className: 'bg-white ring-2 ring-brand-5', ink: 'bg-neutral-700' },
            { label: 'Xám', className: 'bg-neutral-200', ink: 'bg-neutral-500' },
            { label: 'Đen trắng', className: 'bg-white', ink: 'bg-black' },
          ].map(({ label, className, ink }) => (
            <div key={label} className="text-center">
              <div className={`mx-auto h-10 w-8 rounded-md border border-line p-1 ${className}`}>
                <div className={`h-0.5 w-full rounded ${ink}`} />
                <div className={`mt-0.5 h-0.5 w-3/4 rounded ${ink}`} />
                <div className={`mt-0.5 h-0.5 w-full rounded ${ink}`} />
              </div>
              <p className="mt-1 text-[9px] font-medium text-muted">{label}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
