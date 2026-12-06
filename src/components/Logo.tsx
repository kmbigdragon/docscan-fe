export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="8" fill="var(--mantine-color-brand-6)" />
      <path
        d="M9.5 13v-2a1.5 1.5 0 0 1 1.5-1.5h2M19 9.5h2a1.5 1.5 0 0 1 1.5 1.5v2M22.5 19v2a1.5 1.5 0 0 1-1.5 1.5h-2M13 22.5h-2A1.5 1.5 0 0 1 9.5 21v-2"
        fill="none"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M7 16h18" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function Logo() {
  return (
    <a
      href="#/"
      className="flex shrink-0 items-center gap-2.5 rounded-lg outline-offset-4 transition-opacity hover:opacity-80"
    >
      <img className="h-10" src="/BIGDRAGONLOGO.webp" alt="Big Dragon" />
      <LogoMark className="size-8" />
      <span className="text-[17px] font-semibold">DocScan</span>
    </a>
  );
}
