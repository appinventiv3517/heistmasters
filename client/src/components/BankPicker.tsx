import { useId } from 'react';
import { BANK_IDS, BANKS, hex, MAP_H, MAP_W, Tile, type BankId } from '@heist/shared';

/** Miniature floor plan drawn from the bank's real collision grid. */
export function BankPlan({ bank, className = '' }: { bank: BankId; className?: string }) {
  const b = BANKS[bank];
  const clip = useId();
  const vault = b.doors.find((d) => d.kind === 'vault')!;
  const vaultRoom = b.rooms.find((r) => r.id === 'vault')!;
  let walls = '';
  for (let y = 0; y < MAP_H; y++)
    for (let x = 0; x < MAP_W; ) {
      if (b.grid.tiles[y * MAP_W + x] !== Tile.Wall) {
        x++;
        continue;
      }
      const start = x;
      while (x < MAP_W && b.grid.tiles[y * MAP_W + x] === Tile.Wall) x++;
      walls += `M${start} ${y}h${x - start}v1h-${x - start}z`;
    }
  return (
    <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className={className} aria-hidden>
      <clipPath id={clip}>
        <rect width={MAP_W} height={MAP_H} rx="2" />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect width={MAP_W} height={MAP_H} fill={hex(b.theme.wall)} />
        <rect x={vaultRoom.x1} y={vaultRoom.y1} width={vaultRoom.x2 - vaultRoom.x1 + 1} height={vaultRoom.y2 - vaultRoom.y1 + 1} fill={hex(b.theme.accent)} opacity="0.55" />
        <path d={walls} fill={hex(b.theme.wallEdge)} />
        {b.extractions.map((e) => (
          <rect key={e.id} x={e.x1} y={e.y1} width={e.x2 - e.x1 + 1} height={e.y2 - e.y1 + 1} fill="#22e39a" />
        ))}
        <rect x={vault.x1} y={vault.y1} width={vault.x2 - vault.x1 + 1} height="1" fill="#ff3b5c" />
      </g>
    </svg>
  );
}

/** Painting of the bank with its floor plan in the corner. */
export function BankArt({ bank }: { bank: BankId }) {
  return (
    <div className="relative overflow-hidden rounded-lg">
      <img src={`/art/bank-${bank}.webp`} alt="" draggable={false} className="block aspect-[3/2] w-full object-cover" />
      <div className="absolute bottom-1 right-1 w-[38%] rounded bg-black/60 p-0.5">
        <BankPlan bank={bank} className="block w-full" />
      </div>
    </div>
  );
}

export function BankPicker({ value, onChange, disabled }: { value: BankId; onChange: (b: BankId) => void; disabled?: boolean }) {
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {BANK_IDS.map((id) => {
          const b = BANKS[id];
          const accent = hex(b.theme.accent);
          const selected = value === id;
          return (
            <button
              key={id}
              disabled={disabled}
              onClick={() => onChange(id)}
              aria-pressed={selected}
              className="rounded-xl border border-white/10 bg-white/[0.02] p-2 text-left transition hover:border-white/25 disabled:cursor-default"
              style={selected ? { borderColor: accent, boxShadow: `0 0 0 1px ${accent}66, 0 8px 30px -12px ${accent}` } : undefined}
            >
              <BankArt bank={id} />
              <div className="mt-2 font-display text-sm font-bold uppercase leading-tight" style={{ color: selected ? accent : undefined }}>
                {b.icon} {b.short}
              </div>
              <div className="text-[11px] text-steel-400">{b.tagline}</div>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-steel-300">{BANKS[value].description}</p>
      <p className="mt-1 text-[11px] text-steel-400">On the plan: highlighted room = vault, red = vault door, green = exits.</p>
    </div>
  );
}
