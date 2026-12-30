import { useState } from 'react';
import { BANKS, DEFAULT_BANK, DIFFICULTY_LABEL, MATCH_DURATIONS, MAX_PLAYERS, MIN_PLAYERS, formatClock, type Difficulty, type RoomSettings } from '@heist/shared';
import { useApp } from '../store/appStore';
import { BankPicker } from '../components/BankPicker';
import { Button, PageShell, Spinner } from '../components/ui';

export function Segmented<T extends string | number>({ value, options, onChange, disabled }: { value: T; options: { v: T; label: string; hint?: string }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={String(o.v)}
          disabled={disabled}
          onClick={() => onChange(o.v)}
          className={`min-w-0 rounded-lg border-2 px-2 py-1.5 text-center transition disabled:cursor-default ${value === o.v ? 'border-loot bg-loot/10 text-white shadow-[0_0_16px_-2px_#22e39a]' : 'border-white/15 bg-black/35 text-steel-100 hover:border-white/25 disabled:hover:border-white/10'}`}
        >
          <div className="font-heist text-base font-bold uppercase leading-tight sm:text-lg sm:tracking-wide">{o.label}</div>
          {o.hint && <div className="text-[11px] text-steel-400">{o.hint}</div>}
        </button>
      ))}
    </div>
  );
}

export function SettingsEditor({ settings, onChange, disabled }: { settings: RoomSettings; onChange: (p: Partial<RoomSettings>) => void; disabled?: boolean }) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="label mb-2">Target bank</div>
        <BankPicker value={settings.bank} disabled={disabled} onChange={(bank) => onChange({ bank })} />
      </div>
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="label">Max players</span>
          <span className="font-display text-lg font-bold text-white">{settings.maxPlayers}</span>
        </div>
        <input
          type="range"
          className="w-full"
          min={MIN_PLAYERS}
          max={MAX_PLAYERS}
          value={settings.maxPlayers}
          disabled={disabled}
          onChange={(e) => onChange({ maxPlayers: Number(e.target.value) })}
          aria-label="Max players"
        />
      </div>
      <div>
        <div className="label mb-2">Heist length</div>
        <Segmented
          value={settings.duration}
          disabled={disabled}
          onChange={(v) => onChange({ duration: v })}
          options={MATCH_DURATIONS.map((d) => ({ v: d, label: formatClock(d), hint: d === 180 ? 'Quick' : d === 270 ? 'Standard' : 'Extended' }))}
        />
      </div>
      <div>
        <div className="label mb-2">Security level</div>
        <Segmented<Difficulty>
          value={settings.difficulty}
          disabled={disabled}
          onChange={(v) => onChange({ difficulty: v })}
          options={(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => ({ v: d, label: DIFFICULTY_LABEL[d], hint: d === 'easy' ? '4 guards' : d === 'normal' ? '6 guards' : '8 fast guards' }))}
        />
      </div>
      <div>
        <div className="label mb-2">Visibility</div>
        <Segmented
          value={settings.isPublic ? 'public' : 'private'}
          disabled={disabled}
          onChange={(v) => onChange({ isPublic: v === 'public' })}
          options={[
            { v: 'private', label: 'Private', hint: 'Invite only' },
            { v: 'public', label: 'Public', hint: 'Open to Play Now' },
          ]}
        />
      </div>
    </div>
  );
}

export function CreateRoom() {
  const go = useApp((s) => s.go);
  const create = useApp((s) => s.createRoom);
  const busy = useApp((s) => s.busy);
  const [settings, setSettings] = useState<RoomSettings>({ bank: DEFAULT_BANK, maxPlayers: 8, duration: 270, difficulty: 'normal', isPublic: false });
  return (
    <PageShell title="Plan a heist" onBack={() => go('menu')}>
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="hx p-6">
          <SettingsEditor settings={settings} onChange={(p) => setSettings({ ...settings, ...p })} />
        </div>
        <div className="hx flex flex-col justify-between gap-6 p-6">
          <div>
            <div className="label">Briefing</div>
            <p className="mt-3 text-steel-300">
              A unique 6-character room code and invite link are generated when you create the room. You control the start of the heist and can remove players from the lobby.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-steel-300">
              <li>• Target: {BANKS[settings.bank].name}</li>
              <li>• Up to {settings.maxPlayers} thieves</li>
              <li>• {formatClock(settings.duration)} heist with security escalation at halftime</li>
              <li>• {DIFFICULTY_LABEL[settings.difficulty]} security</li>
            </ul>
          </div>
          <Button variant="primary" size="lg" disabled={busy} onClick={() => create(settings)}>
            {busy && <Spinner />} Create room
          </Button>
        </div>
      </div>
    </PageShell>
  );
}
