export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="select-none">
      <div className="flex items-center gap-3">
        <svg width={compact ? 34 : 56} height={compact ? 34 : 56} viewBox="0 0 64 64" aria-hidden>
          <rect width="64" height="64" rx="16" fill="#0b0f19" stroke="#22e39a" strokeOpacity=".5" />
          <path d="M12 27c7-9 33-9 40 0l-4 6c-7-5-25-5-32 0z" fill="#22e39a" />
          <circle cx="23" cy="39" r="5.5" fill="#22e39a" />
          <circle cx="41" cy="39" r="5.5" fill="#22e39a" />
          <path d="M29 39h6" stroke="#22e39a" strokeWidth="2.5" />
        </svg>
        <div className="leading-none">
          <div className={`font-display font-bold uppercase tracking-[0.08em] text-white ${compact ? 'text-xl' : 'text-4xl sm:text-6xl'}`}>
            Heist<span className="text-loot text-glow">Masters</span>
          </div>
          {!compact && <div className="mt-2 font-display text-xs font-semibold uppercase tracking-[0.5em] text-steel-400 sm:text-sm">The Ultimate Robbery</div>}
        </div>
      </div>
    </div>
  );
}
