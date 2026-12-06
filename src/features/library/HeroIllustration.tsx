const TEXT_LINES = [100, 94, 97, 86, 92, 58]
const MORE_LINES = [96, 90, 74]
const BRACKETS = [
  '-top-2 -left-2 border-t-[3px] border-l-[3px] rounded-tl-md',
  '-top-2 -right-2 border-t-[3px] border-r-[3px] rounded-tr-md',
  '-bottom-2 -right-2 border-b-[3px] border-r-[3px] rounded-br-md',
  '-bottom-2 -left-2 border-b-[3px] border-l-[3px] rounded-bl-md',
]

/** Decorative: a photographed page with its four detected corners marked. */
export function HeroIllustration() {
  return (
    <div className="relative mx-auto hidden aspect-5/4 w-full max-w-[460px] lg:block" aria-hidden>
      <div className="bg-dots absolute inset-0 rounded-2xl border border-line bg-surface-2" />

      <div className="absolute top-1/2 left-1/2 aspect-210/297 h-[78%] -translate-x-1/2 -translate-y-1/2 -rotate-3">
        <div className="relative size-full overflow-hidden rounded-sm bg-white p-[9%] shadow-md">
          <div className="h-2.5 w-2/3 rounded-sm bg-neutral-800/85" />
          <div className="mt-2 h-1.5 w-1/3 rounded-sm bg-neutral-300" />
          <div className="mt-5 space-y-1.5">
            {TEXT_LINES.map((width, i) => (
              <div key={i} style={{ width: `${width}%` }} className="h-1.5 rounded-sm bg-neutral-200" />
            ))}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-1.5">
            <div className="col-span-2 h-14 rounded-sm bg-neutral-300" />
            <div className="h-14 rounded-sm bg-amber-100" />
          </div>
          <div className="mt-4 space-y-1.5">
            {MORE_LINES.map((width, i) => (
              <div key={i} style={{ width: `${width}%` }} className="h-1.5 rounded-sm bg-neutral-200" />
            ))}
          </div>
        </div>
        {BRACKETS.map((position) => (
          <span key={position} className={`absolute size-7 border-brand-6 ${position}`} />
        ))}
      </div>
    </div>
  )
}
