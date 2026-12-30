import { BOT_LEVELS, BOT_LEVEL_INFO, CLASS_IDS, CLASSES, hex, type BotLevel, type BotSetup, type ClassId } from '@heist/shared';
import { ClassPortrait } from './ClassPortrait';

export const LEVEL_COLOR: Record<BotLevel, string> = { easy: '#22e39a', medium: '#ffb020', hard: '#ff3b5c' };

export function LevelBadge({ level }: { level: BotLevel }) {
  return (
    <span className="chip !py-0 text-[10px]" style={{ color: LEVEL_COLOR[level], borderColor: `${LEVEL_COLOR[level]}66` }}>
      🤖 {BOT_LEVEL_INFO[level].name}
    </span>
  );
}

export function LevelPicker({ value, onChange, label }: { value: BotLevel | null; onChange: (l: BotLevel) => void; label: string }) {
  return (
    <div className="inline-flex overflow-hidden rounded-lg border border-white/10" role="group" aria-label={label}>
      {BOT_LEVELS.map((l) => (
        <button
          key={l}
          onClick={() => onChange(l)}
          aria-pressed={value === l}
          title={BOT_LEVEL_INFO[l].hint}
          className="px-3 py-1 font-heist text-base font-bold uppercase tracking-wide text-steel-300 transition hover:text-white"
          style={value === l ? { backgroundColor: LEVEL_COLOR[l], color: '#07090f' } : undefined}
        >
          {BOT_LEVEL_INFO[l].name}
        </button>
      ))}
    </div>
  );
}

export function HeroSelect({ value, onChange, label }: { value: ClassId; onChange: (c: ClassId) => void; label: string }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as ClassId)}
      aria-label={label}
      className="min-w-0 flex-1 rounded-lg border-2 border-loot/35 bg-[#0a1a18] px-2 py-0.5 font-heist text-lg font-bold uppercase italic tracking-wide outline-none focus:border-loot"
      style={{ color: hex(CLASSES[value].color) }}
    >
      {CLASS_IDS.map((c) => (
        <option key={c} value={c} style={{ color: '#e8edf7' }}>
          {CLASSES[c].name}
        </option>
      ))}
    </select>
  );
}

/** One computer opponent: portrait, hero, difficulty, remove. */
export function BotRow({ bot, name, onChange, onRemove }: { bot: BotSetup; name: string; onChange: (p: Partial<BotSetup>) => void; onRemove?: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-black/35 p-2">
      <ClassPortrait classId={bot.classId} size={44} />
      <div className="flex min-w-[8rem] flex-1 flex-col gap-1">
        <span className="truncate text-xs text-steel-400">{name}</span>
        <HeroSelect value={bot.classId} onChange={(classId) => onChange({ classId })} label={`Hero for ${name}`} />
      </div>
      <LevelPicker value={bot.level} onChange={(level) => onChange({ level })} label={`Difficulty for ${name}`} />
      <button
        onClick={onRemove}
        disabled={!onRemove}
        className="rounded-lg px-2 py-1 text-sm text-steel-400 transition hover:bg-danger/20 hover:text-danger disabled:invisible"
        aria-label={`Remove ${name}`}
      >
        ✕
      </button>
    </div>
  );
}

/** A hero nobody has picked yet, if there is one. */
export function freeHero(taken: ClassId[]): ClassId {
  const free = CLASS_IDS.filter((c) => !taken.includes(c));
  const pool = free.length ? free : CLASS_IDS;
  return pool[Math.floor(Math.random() * pool.length)];
}
