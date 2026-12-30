export function Logo({ compact = false }: { compact?: boolean }) {
  const ink = { WebkitTextStroke: compact ? '5px #05080b' : '12px #05080b', paintOrder: 'stroke fill' as const };
  if (compact)
    return (
      <div className="flex select-none items-center gap-3" aria-label="Heist Masters">
        <Mask size={44} />
        <div className="-rotate-2 font-heist text-4xl font-black uppercase italic leading-none" aria-hidden>
          <span className="text-white" style={ink}>
            Heist
          </span>{' '}
          <span className="text-loot drop-shadow-[0_0_12px_rgba(34,227,154,.5)]" style={ink}>
            Masters
          </span>
        </div>
      </div>
    );
  return (
    <div className="select-none text-center" role="img" aria-label="Heist Masters – The Ultimate Robbery">
      <div className="mx-auto w-fit -rotate-[5deg] font-heist font-black uppercase italic leading-[0.8] tracking-tight" aria-hidden>
        <div className="-translate-x-[6%] text-[5.6rem] text-white drop-shadow-[0_6px_0_#000] sm:text-[7rem]" style={ink}>
          Heist
        </div>
        <div className="text-[6rem] drop-shadow-[0_6px_0_#000] sm:text-[7.6rem]" style={ink}>
          <span className="bg-gradient-to-b from-[#7dffb0] via-[#22e67a] to-[#12a85c] bg-clip-text" style={{ WebkitTextFillColor: '#25e67d' }}>
            Masters
          </span>
        </div>
        <svg viewBox="0 0 400 26" className="-mt-1 w-full drop-shadow-[0_4px_0_#000]">
          <path d="M8 18L250 8l-14 9L396 2 214 24l12-9z" fill="#25e67d" stroke="#05080b" strokeWidth="3" />
        </svg>
      </div>
      <div className="mt-3 flex items-center justify-center gap-3 font-heist text-lg font-bold uppercase italic tracking-[0.22em] text-white" aria-hidden>
        <span className="h-0.5 w-10 bg-loot" />
        The Ultimate Robbery
        <span className="h-0.5 w-10 bg-loot" />
      </div>
    </div>
  );
}

function Mask({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="-rotate-3">
      <rect x="2" y="2" width="60" height="60" rx="13" fill="#07110f" stroke="#22e39a" strokeWidth="4" />
      <path d="M9 27q23-12 46 0-1 16-14 15-6-1-9-7-3 6-9 7Q10 43 9 27z" fill="#22e39a" />
    </svg>
  );
}
