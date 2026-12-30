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
    <PageShell title="Play vs computer" onBack={() => go('menu')} wide>
      <div className="grid gap-4 lg:grid-cols-[1fr_1.08fr]">
        <section className="hx p-4 sm:p-5">
          <h2 className="heading border-b border-loot/25 pb-2 text-2xl leading-none">1. Your hero</h2>
          <div className="mt-3 grid grid-cols-3 gap-x-2 gap-y-2.5 sm:grid-cols-5">
            {CLASS_IDS.map((c) => {
              const col = hex(CLASSES[c].color);
              const on = hero === c;
              return (
                <button
                  key={c}
                  onClick={() => update({ hero: c })}
                  aria-pressed={on}
                  className="flex flex-col items-center rounded-xl border-2 border-transparent p-1 transition hover:bg-white/5"
                  style={on ? { borderColor: col, boxShadow: `0 0 22px -3px ${col}, inset 0 0 16px -6px ${col}` } : undefined}
                >
                  <ClassPortrait classId={c} size={76} />
                  <span className="mt-1 font-heist text-base font-bold uppercase leading-none tracking-wide text-white">{CLASSES[c].name}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex items-stretch overflow-hidden rounded-xl border border-white/20 bg-black/45">
            <img src={`/art/hero-${hero}.webp`} alt="" className="w-28 shrink-0 object-cover sm:w-32" style={{ clipPath: 'polygon(0 0,100% 0,84% 100%,0 100%)' }} />
            <div className="min-w-0 p-3 text-sm text-steel-100">
              <div className="font-heist text-2xl font-extrabold uppercase italic leading-none" style={{ color: hex(h.color) }}>
                {h.name}
              </div>
              <div className="mt-1 text-xs text-steel-300">{h.perks.join(' · ')}</div>
              <div className="mt-2 text-xs leading-relaxed">
                <span className="kbd mr-1.5 !border-loot !text-loot">Q</span>
                <b className="uppercase text-white">{h.ability.name}:</b> {h.ability.description}
              </div>
            </div>
          </div>
        </section>

        <section className="hx flex flex-col p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-loot/25 pb-2">
            <h2 className="heading text-2xl leading-none">2. Computer opponents ({bots.length})</h2>
            <div className="flex items-center gap-2">
              <span className="font-heist text-base font-semibold uppercase text-steel-300">Set all</span>
              <LevelPicker value={shared} onChange={(level) => update({ bots: bots.map((b) => ({ ...b, level })) })} label="Difficulty for all opponents" />
            </div>
          </div>
          <div className="scrollbar-thin mt-3 flex flex-col gap-2 lg:max-h-[252px] lg:overflow-y-auto lg:pr-1">
            {bots.map((b, i) => (
              <BotRow key={b.key} bot={b} name={`Opponent ${i + 1}`} onChange={(p) => setBot(b.key, p)} onRemove={bots.length > 1 ? () => update({ bots: bots.filter((x) => x.key !== b.key) }) : undefined} />
            ))}
          </div>
          {bots.length < MAX_PLAYERS - 1 && (
            <button
              onClick={() => update({ bots: [...bots, { key: nextKey++, classId: freeHero([hero, ...bots.map((b) => b.classId)]), level: shared ?? 'medium' }] })}
              className="mt-2.5 rounded-xl border-2 border-dashed border-loot/70 bg-loot/[0.04] p-2 font-heist text-xl font-extrabold uppercase italic text-white transition hover:bg-loot/15"
            >
              + Add opponent
            </button>
          )}
          <ul className="mt-auto space-y-0.5 pt-3 text-sm text-steel-100">
            {BOT_LEVELS.map((l) => (
              <li key={l}>
                <b className="mr-1.5 font-heist text-base uppercase tracking-wide" style={{ color: LEVEL_COLOR[l] }}>
                  {BOT_LEVEL_INFO[l].name}:
                </b>
                {BOT_LEVEL_INFO[l].hint}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.24fr_1fr]">
        <section className="hx p-4 sm:p-5">
          <h2 className="heading mb-3 text-2xl leading-none">3. Target bank</h2>
          <BankPicker row value={settings.bank} onChange={(bank) => update({ settings: { ...settings, bank } })} />
        </section>

        <section className="hx flex flex-col gap-3 p-4 sm:p-5">
          <div>
            <div className="heading mb-1.5 text-xl leading-none">Heist length</div>
            <Segmented value={settings.duration} onChange={(duration) => update({ settings: { ...settings, duration } })} options={MATCH_DURATIONS.map((d) => ({ v: d, label: formatClock(d) }))} />
          </div>
          <div>
            <div className="heading mb-1.5 text-xl leading-none">Bank security</div>
            <Segmented<Difficulty>
              value={settings.difficulty}
              onChange={(difficulty) => update({ settings: { ...settings, difficulty } })}
              options={(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => ({ v: d, label: DIFFICULTY_LABEL[d], hint: d === 'easy' ? '4 guards' : d === 'normal' ? '6 guards' : '8 fast guards' }))}
            />
          </div>
          <Button variant="primary" size="lg" className="mt-auto !text-3xl" disabled={busy || !connected} onClick={() => playSolo(settings, hero, bots.map(({ classId, level }) => ({ classId, level })))}>
            {busy ? <Spinner /> : '▶'} Start heist
          </Button>
          <p className="text-center text-xs text-steel-300">Practice heists don't count towards your stats or the leaderboard.</p>
        </section>
      </div>
    </PageShell>
  );
}
