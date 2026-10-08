import { useId } from "react";

export function LogoMark({ className }: { className?: string }) {
  const gradient = useId();
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7880fd" />
          <stop offset="1" stopColor="#3a3dc4" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill={`url(#${gradient})`} />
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
      className="flex shrink-0 items-center gap-2.5 rounded-lg outline-offset-4 hover:cursor-pointer hover:scale-105 active:scale-95 duration-300 transition-all"
    >
      <img className="h-10" src="/BIGDRAGONLOGO.webp" alt="Big Dragon" />
      <LogoMark className="size-8 drop-shadow-[0_4px_10px_rgba(83,89,245,0.35)]" />
      <span className="text-[17px] font-bold tracking-tight">DocScan</span>
    </a>
  );
}
