export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-brand-ink"
        aria-hidden
      >
        <svg viewBox="0 0 32 32" className="h-5 w-5">
          <circle cx="16" cy="16" r="3.2" fill="currentColor" />
          <path
            d="M16 6v4M16 22v4M6 16h4M22 16h4"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span className="text-[15px] font-semibold tracking-tight">OmniConnect</span>
    </div>
  );
}
