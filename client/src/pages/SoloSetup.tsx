import { useState } from 'react';
import { BOT_LEVEL_INFO, BOT_LEVELS, CLASS_IDS, CLASSES, DEFAULT_BANK, DIFFICULTY_LABEL, formatClock, hex, MATCH_DURATIONS, MAX_PLAYERS, type BotLevel, type BotSetup, type ClassId, type Difficulty, type RoomSettings } from '@heist/shared';
import { useApp } from '../store/appStore';
import { BankPicker } from '../components/BankPicker';
import { BotRow, freeHero, LEVEL_COLOR, LevelPicker } from '../components/BotControls';
import { ClassPortrait } from '../components/ClassPortrait';
import { Button, PageShell, Spinner } from '../components/ui';
import { Segmented } from './CreateRoom';

interface Setup {
  hero: ClassId;
  bots: (BotSetup & { key: number })[];
  settings: Pick<RoomSettings, 'bank' | 'duration' | 'difficulty'>;
}

let nextKey = 4;
const START: Setup = {
  hero: 'tiltstrike',
  bots: [
    { key: 1, classId: 'monsoon', level: 'medium' },
    { key: 2, classId: 'kilnheart', level: 'medium' },
    { key: 3, classId: 'rosebriar', level: 'medium' },
  ],
  settings: { bank: DEFAULT_BANK, duration: 270, difficulty: 'normal' },
};
// Remembered while the page is open, so "one more round" keeps the same line-up.
let last = START;

export function SoloSetup() {
  const go = useApp((s) => s.go);
  const playSolo = useApp((s) => s.playSolo);
  const busy = useApp((s) => s.busy);
  const connected = useApp((s) => s.connection === 'connected');
  const [setup, setSetup] = useState<Setup>(last);
  const { hero, bots, settings } = setup;
  const update = (p: Partial<Setup>) => setSetup((last = { ...setup, ...p }));
  const setBot = (key: number, p: Partial<BotSetup>) => update({ bots: bots.map((b) => (b.key === key ? { ...b, ...p } : b)) });
  const shared: BotLevel | null = bots.every((b) => b.level === bots[0].level) ? bots[0].level : null;
  const h = CLASSES[hero];

  return (
    <PageShell title="Play vs computer" onBack={() => go('menu')}>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className="panel p-5">
          <h2 className="heading mb-3 text-lg">1. Your hero</h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {CLASS_IDS.map((c) => {
              const col = hex(CLASSES[c].color);
              return (
                <button
                  key={c}
                  onClick={() => update({ hero: c })}
                  aria-pressed={hero === c}
                  className="flex flex-col items-center rounded-xl border border-white/10 bg-white/[0.02] p-2 transition hover:border-white/30"
                  style={hero === c ? { borderColor: col, boxShadow: `0 0 0 1px ${col}, 0 8px 26px -10px ${col}` } : undefined}
                >
                  <ClassPortrait classId={c} size={64} />
                  <span className="mt-1 font-display text-[11px] font-bold uppercase text-white">{CLASSES[c].name}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 rounded-xl bg-black/25 p-3 text-xs text-steel-300">
            <span className="font-display text-sm font-bold uppercase" style={{ color: hex(h.color) }}>
              {h.name}
            </span>{' '}
            · {h.perks.join(' · ')}
            <div className="mt-1">
              <span className="kbd mr-1">Q</span>
              <b className="text-white">{h.ability.name}:</b> {h.ability.description}
            </div>
          </div>
        </section>

        <section className="panel p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="heading text-lg">2. Computer opponents ({bots.length})</h2>
            <div className="flex items-center gap-2">
              <span className="text-xs text-steel-400">Set all</span>
              <LevelPicker value={shared} onChange={(level) => update({ bots: bots.map((b) => ({ ...b, level })) })} label="Difficulty for all opponents" />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            {bots.map((b, i) => (
              <BotRow key={b.key} bot={b} name={`Opponent ${i + 1}`} onChange={(p) => setBot(b.key, p)} onRemove={bots.length > 1 ? () => update({ bots: bots.filter((x) => x.key !== b.key) }) : undefined} />
            ))}
            {bots.length < MAX_PLAYERS - 1 && (
              <button
                onClick={() => update({ bots: [...bots, { key: nextKey++, classId: freeHero([hero, ...bots.map((b) => b.classId)]), level: shared ?? 'medium' }] })}
                className="rounded-xl border border-dashed border-white/15 p-3 text-sm font-semibold text-steel-300 transition hover:border-loot/60 hover:text-white"
              >
                + Add opponent
              </button>
            )}
          </div>
          <ul className="mt-3 space-y-1 text-xs text-steel-400">
            {BOT_LEVELS.map((l) => (
              <li key={l}>
                <b style={{ color: LEVEL_COLOR[l] }}>{BOT_LEVEL_INFO[l].name}:</b> {BOT_LEVEL_INFO[l].hint}
              </li>
            ))}
          </ul>
        </section>

        <section className="panel p-5">
          <h2 className="heading mb-3 text-lg">3. Target bank</h2>
          <BankPicker value={settings.bank} onChange={(bank) => update({ settings: { ...settings, bank } })} />
        </section>

        <section className="panel flex flex-col gap-5 p-5">
          <div>
            <div className="label mb-2">Heist length</div>
            <Segmented value={settings.duration} onChange={(duration) => update({ settings: { ...settings, duration } })} options={MATCH_DURATIONS.map((d) => ({ v: d, label: formatClock(d) }))} />
          </div>
          <div>
            <div className="label mb-2">Bank security</div>
            <Segmented<Difficulty>
              value={settings.difficulty}
              onChange={(difficulty) => update({ settings: { ...settings, difficulty } })}
              options={(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => ({ v: d, label: DIFFICULTY_LABEL[d], hint: d === 'easy' ? '4 guards' : d === 'normal' ? '6 guards' : '8 fast guards' }))}
            />
          </div>
          <Button variant="primary" size="lg" disabled={busy || !connected} onClick={() => playSolo(settings, hero, bots.map(({ classId, level }) => ({ classId, level })))}>
            {busy ? <Spinner /> : '▶'} Start heist
          </Button>
          <p className="text-xs text-steel-400">Practice heists don't count towards your stats or the leaderboard.</p>
        </section>
      </div>
    </PageShell>
  );
}
