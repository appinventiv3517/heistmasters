import { useEffect, useRef, useState } from 'react';
import {
  alarmLevel,
  ALARM_LEVEL_NAMES,
  CLASSES,
  formatClock,
  formatMoney,
  GADGETS,
  hex,
  LOOT,
  type ClassId,
  JAIL_PINS,
  JAIL_ZONE,
  jailNeedle,
  jailZone,
  STREAK_MAX,
  STREAK_SECONDS,
  STREAK_STEP,
} from '@heist/shared';
import { useHud, inputState } from '../../store/hudStore';
import { useApp } from '../../store/appStore';
import { isTouchDevice } from '../../services/settings';
import { ClassPortrait } from '../ClassPortrait';
import { Button } from '../ui';

const PHASE_LABEL: Record<string, string> = {
  prep: 'Preparation',
  heist: 'Heist in progress',
  escalation: 'Security escalation',
  final: 'Final escape',
  ended: 'Heist over',
};

function useNow(ms = 100) {
  const [, set] = useState(0);
  useEffect(() => {
    const id = setInterval(() => set((x) => x + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
}

function TopBar() {
  const phase = useHud((s) => s.phase);
  const remaining = useHud((s) => s.remaining);
  const alarm = useHud((s) => s.alarm);
  const active = useHud((s) => s.active);
  const total = useHud((s) => s.total);
  const level = alarmLevel(alarm);
  const levelColor = ['#22e39a', '#ffb020', '#ff7a3d', '#ff3b5c'][level];
  const urgent = phase === 'final' || (phase === 'prep' && remaining < 4);
  return (
    <div className="pointer-events-none absolute left-1/2 top-2 z-20 flex -translate-x-1/2 items-stretch gap-2 sm:top-3">
      <div className="panel-tight hidden items-center gap-2 px-3 py-2 sm:flex">
        <span className="label !text-[10px]">Thieves</span>
        <span className="font-display text-lg font-bold text-white">
          {active}
          <span className="text-steel-500">/{total}</span>
        </span>
      </div>
      <div className={`panel-tight flex min-w-[120px] flex-col items-center px-4 py-1.5 ${urgent ? 'border-danger/60' : ''}`}>
        <span className={`label !text-[9px] ${phase === 'escalation' || phase === 'final' ? '!text-danger' : ''}`}>{PHASE_LABEL[phase]}</span>
        <span className={`font-mono text-2xl font-bold tabular-nums leading-tight ${urgent ? 'animate-pulse text-danger' : 'text-white'}`}>{formatClock(remaining)}</span>
      </div>
      <div className="panel-tight flex w-[150px] flex-col justify-center gap-1 px-3 py-2 sm:w-[210px]">
        <div className="flex items-center justify-between">
          <span className="label !text-[10px]">Alarm</span>
          <span className="font-display text-xs font-bold uppercase" style={{ color: levelColor }}>
            {ALARM_LEVEL_NAMES[level]} · {Math.round(alarm)}%
          </span>
        </div>
        <div className="relative h-2.5 overflow-hidden rounded-full bg-white/10">
          <div className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-300" style={{ width: `${alarm}%`, background: `linear-gradient(90deg, #22e39a, #ffb020 40%, #ff3b5c)` }} />
          {[25, 50, 75].map((t) => (
            <div key={t} className="absolute inset-y-0 w-px bg-black/60" style={{ left: `${t}%` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

function LeftPanel({ classId, color }: { classId: ClassId; color: number }) {
  const self = useHud((s) => s.self);
  const slot = useHud((s) => s.gadgetSlot);
  const offset = useHud((s) => s.serverOffset);
  useNow(200);
  if (!self) return null;
  const cls = CLASSES[classId];
  const now = Date.now() + offset;
  const cap = Math.min(1, self.weight / self.capacity);
  const groups = new Map<string, number>();
  self.inventory.forEach((i) => groups.set(i.type, (groups.get(i.type) ?? 0) + 1));
  const stunLeft = Math.max(0, (self.stunReadyAt - now) / 1000);
  return (
    <div className="pointer-events-none absolute left-2 top-[74px] z-20 w-[190px] sm:left-3 sm:w-[230px] lg:top-3">
      <div className="panel-tight p-3">
        <div className="flex items-center gap-2.5">
          <ClassPortrait classId={classId} size={40} />
          <div className="min-w-0">
            <div className="font-display text-sm font-bold uppercase" style={{ color: hex(cls.color) }}>
              {cls.name}
            </div>
            <div className="text-[11px] text-steel-400">
              Secured <span className="font-bold text-loot">{formatMoney(self.secured)}</span>
            </div>
          </div>
          <div className="ml-auto h-3 w-3 rounded-full" style={{ background: hex(color) }} />
        </div>
        <div className="mt-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="label !text-[10px]">Bag</span>
            <span className={cap >= 1 ? 'font-bold text-warn' : 'text-steel-300'}>
              {self.weight}/{self.capacity}
            </span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full transition-[width]" style={{ width: `${cap * 100}%`, background: cap >= 1 ? '#ffb020' : '#22e39a' }} />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-[11px] text-steel-400">Carrying (unsecured)</span>
            <span className="font-display text-base font-bold text-warn">{formatMoney(self.carriedValue)}</span>
          </div>
          {groups.size > 0 ? (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {[...groups].map(([t, n]) => (
                <span key={t} title={LOOT[t as keyof typeof LOOT].name} className="flex items-center gap-0.5 rounded-lg bg-white/5 py-0.5 pl-0.5 pr-1.5 text-xs font-bold" style={{ color: hex(LOOT[t as keyof typeof LOOT].color) }}>
                  <img src={`/art/loot-${t}.webp`} alt={LOOT[t as keyof typeof LOOT].name} className="h-7 w-7 object-contain" />×{n}
                </span>
              ))}
            </div>
          ) : (
            <div className="mt-1 text-[11px] text-steel-500">Empty – find loot and press E</div>
          )}
        </div>
        <div className="mt-3 border-t border-white/5 pt-2">
          <div className="flex items-center justify-between">
            <span className="label !text-[10px]">Gadgets</span>
            <span className="text-[10px] text-steel-500">
              <span className="kbd !min-w-0 !px-1 !text-[9px]">R</span> cycle
            </span>
          </div>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            {[0, 1, 2].map((i) => {
              const g = self.gadgets[i];
              const sel = i === Math.min(slot, Math.max(0, self.gadgets.length - 1)) && !!g;
              return (
                <div
                  key={i}
                  className={`flex aspect-square flex-col items-center justify-center rounded-lg border text-lg ${sel ? 'border-loot bg-loot/10' : 'border-white/10 bg-black/20'}`}
                  title={g ? GADGETS[g].name : 'Empty slot'}
                >
                  {g ? GADGETS[g].icon : <span className="text-steel-600">·</span>}
                  {g && <span className="text-[8px] font-bold uppercase text-steel-300">{g}</span>}
                </div>
              );
            })}
          </div>
          {stunLeft > 0 && <div className="mt-1 text-[10px] text-steel-400">Stun recharging {Math.ceil(stunLeft)}s</div>}
        </div>
      </div>
    </div>
  );
}

function RightPanel() {
  const rows = useHud((s) => s.rows);
  return (
    <div className="pointer-events-none absolute right-2 top-[74px] z-20 hidden w-[210px] sm:right-3 md:block lg:top-3">
      <div className="panel-tight p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="label !text-[10px]">Live ranking</span>
          <span className="text-[10px] text-steel-500">
            <span className="kbd !min-w-0 !px-1 !text-[9px]">Tab</span>
          </span>
        </div>
        <div className="flex flex-col gap-1">
          {rows.map((r, i) => (
            <div key={r.id} className={`flex items-center gap-2 rounded-md px-1.5 py-1 text-xs ${r.isYou ? 'bg-white/[0.06]' : ''}`}>
              <span className="w-3 font-mono text-steel-500">{i + 1}</span>
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: hex(r.color) }} />
              <span className={`min-w-0 flex-1 truncate ${r.status === 'extracted' ? 'text-loot' : r.connected ? 'text-white' : 'text-steel-500'}`}>{r.name}</span>
              <StatusIcon status={r.status} />
              <span className="font-mono font-bold tabular-nums text-steel-100">{r.secured >= 1000 ? `$${(r.secured / 1000).toFixed(r.secured % 1000 ? 1 : 0)}k` : `$${r.secured}`}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatusIcon({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    extracted: ['✓', 'text-loot'],
    detained: ['🚨', ''],
    stunned: ['⚡', 'text-yellow-300'],
    left: ['✕', 'text-steel-500'],
  };
  const m = map[status];
  return m ? <span className={`text-[10px] ${m[1]}`}>{m[0]}</span> : null;
}

function BottomBar({ classId }: { classId: ClassId }) {
  const prompt = useHud((s) => s.prompt);
  const self = useHud((s) => s.self);
  const offset = useHud((s) => s.serverOffset);
  const showControls = useApp((s) => s.settings.showControls);
  useNow(100);
  if (!self) return null;
  const cls = CLASSES[classId];
  const now = Date.now() + offset;
  const cd = Math.max(0, (self.abilityReadyAt - now) / 1000);
  const dash = Math.max(0, (self.dashReadyAt - now) / 1000);
  const rewind = Math.max(0, (self.rewindReadyAt - now) / 1000);
  const active = self.abilityActiveUntil > now;
  const pct = cd > 0 ? 1 - cd / cls.ability.cooldown : 1;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-2 z-20 flex flex-col items-center gap-2 px-2 sm:bottom-3">
      {self.action ? (
        <div className="panel-tight flex w-[min(92vw,380px)] flex-col gap-1.5 px-4 py-2.5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-white">{self.action.label}</span>
            <span className="font-mono text-xs text-steel-400">{(self.action.total * (1 - self.action.progress)).toFixed(1)}s</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-gradient-to-r from-loot to-[#5effc1] transition-[width] duration-100" style={{ width: `${self.action.progress * 100}%` }} />
          </div>
          <span className="text-[11px] text-steel-400">Stay close · press E to cancel</span>
        </div>
      ) : prompt ? (
        <div className={`panel-tight flex max-w-[92vw] animate-rise items-center gap-3 px-4 py-2.5 ${prompt.ok ? '' : 'border-warn/40'}`} key={prompt.key}>
          <span className="kbd !text-sm">E</span>
          <div>
            <div className={`text-sm font-semibold ${prompt.ok ? 'text-white' : 'text-warn'}`}>{prompt.text}</div>
            {prompt.sub && <div className="text-[11px] text-steel-400">{prompt.sub}</div>}
          </div>
        </div>
      ) : null}
      <div className="flex items-end gap-2">
        <div className={`panel-tight relative flex items-center gap-2.5 overflow-hidden px-3 py-2 ${active ? 'border-loot/60' : ''}`}>
          <div className="absolute inset-y-0 left-0 bg-loot/10" style={{ width: `${pct * 100}%` }} />
          <span className="kbd relative">Q</span>
          <div className="relative">
            <div className={`text-xs font-bold ${cd > 0 ? 'text-steel-400' : 'text-white'}`}>{cls.ability.name}</div>
            <div className="text-[10px] text-steel-500">{active ? 'ACTIVE' : cd > 0 ? `${Math.ceil(cd)}s` : 'Ready'}</div>
          </div>
        </div>
        <div className="panel-tight flex items-center gap-2.5 px-3 py-2">
          <span className="kbd">Shift</span>
          <div>
            <div className={`text-xs font-bold ${dash > 0 ? 'text-steel-400' : 'text-warn'}`}>Dash</div>
            <div className="text-[10px] text-steel-500">{dash > 0 ? `${dash.toFixed(0)}s` : 'Ready'}</div>
          </div>
        </div>
        <div className="panel-tight flex items-center gap-2.5 px-3 py-2">
          <span className="kbd">F</span>
          <div>
            <div className={`text-xs font-bold ${rewind > 0 ? 'text-steel-400' : 'text-cyan-300'}`}>Rewind</div>
            <div className="text-[10px] text-steel-500">{rewind > 0 ? `${Math.ceil(rewind)}s` : 'Ready'}</div>
          </div>
        </div>
        {showControls && (
          <div className="panel-tight hidden items-center gap-3 px-3 py-2 text-[11px] text-steel-400 lg:flex">
            <span>
              <span className="kbd">W</span>
              <span className="kbd">A</span>
              <span className="kbd">S</span>
              <span className="kbd">D</span> move
            </span>
            <span>
              <span className="kbd">E</span> interact
            </span>
            <span>
              <span className="kbd">Space</span> gadget
            </span>
            <span>
              <span className="kbd">Tab</span> scores
            </span>
            <span>
              <span className="kbd">Esc</span> menu
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function Feed() {
  const feed = useHud((s) => s.feed);
  const colors = { info: 'text-steel-200', loot: 'text-loot', warn: 'text-warn', danger: 'text-danger' };
  return (
    <div className="pointer-events-none absolute bottom-28 left-2 z-20 flex w-[min(70vw,320px)] flex-col gap-1 sm:left-3">
      {feed.map((f) => (
        <div key={f.id} className={`animate-rise rounded-lg bg-black/55 px-3 py-1.5 text-xs font-medium backdrop-blur ${colors[f.tone]}`}>
          {f.text}
        </div>
      ))}
    </div>
  );
}

function BannerView() {
  const banner = useHud((s) => s.banner);
  const comic = useApp((s) => s.settings.comicStyle);
  const jailed = useHud((s) => s.self?.status === 'detained');
  if (!banner || jailed) return null;
  if (comic) {
    const fill = { info: '#38bdf8', warn: '#ffc21a', danger: '#ff3b5c', success: '#22e39a' }[banner.tone];
    return (
      <div key={banner.id} className="pointer-events-none absolute inset-x-0 top-[20%] z-30 flex animate-pop flex-col items-center px-4 text-center">
        <div className="comic-banner font-comic text-3xl uppercase sm:text-5xl" style={{ backgroundColor: fill }}>
          {banner.title}
        </div>
        {banner.sub && <div className="comic-caption">{banner.sub}</div>}
      </div>
    );
  }
  const tone = { info: 'text-white', warn: 'text-warn', danger: 'text-danger', success: 'text-loot' }[banner.tone];
  return (
    <div key={banner.id} className="pointer-events-none absolute inset-x-0 top-[22%] z-30 flex animate-pop flex-col items-center px-4 text-center">
      <div className={`font-display text-4xl font-bold uppercase tracking-wider drop-shadow-[0_4px_20px_rgba(0,0,0,.8)] sm:text-6xl ${tone}`}>{banner.title}</div>
      {banner.sub && <div className="mt-2 rounded-full bg-black/60 px-4 py-1.5 text-sm text-steel-100 backdrop-blur">{banner.sub}</div>}
    </div>
  );
}

/** Lock-picking: stop the pick inside the glowing gap, three times. */
function JailLockPanel() {
  const self = useHud((s) => s.self);
  const offset = useHud((s) => s.serverOffset);
  const needle = useRef<HTMLDivElement>(null);
  const lock = self?.status === 'detained' ? self.jail : null;
  useEffect(() => {
    if (!lock) return;
    let id = 0;
    const tick = () => {
      if (needle.current) needle.current.style.left = `${jailNeedle(lock, Date.now() + offset) * 100}%`;
      id = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(id);
  }, [lock, offset]);
  if (!self || !lock) return null;
  const left = Math.max(0, (self.statusUntil - (Date.now() + offset)) / 1000);
  return (
    <button
      type="button"
      onPointerDown={() => inputState.queued.push('interact')}
      className="pointer-events-auto absolute inset-x-0 bottom-[3%] z-30 mx-auto flex w-[min(92vw,460px)] flex-col items-center gap-2 rounded-2xl border-4 border-[#07060d] bg-ink-900/90 px-5 py-3 shadow-[7px_7px_0_#07060d]"
    >
      <div className="self-start font-comic text-2xl uppercase tracking-wide text-warn">Pick the lock!</div>
      <div className="absolute right-4 top-3 flex gap-1.5">
        {Array.from({ length: JAIL_PINS }, (_, i) => (
          <span key={i} className={`flex h-7 w-7 items-center justify-center rounded-full border-2 text-lg ${i < lock.hits ? 'border-loot bg-loot text-ink-950' : 'border-white/25 text-white/30'}`}>
            {i < lock.hits ? '✓' : '●'}
          </span>
        ))}
      </div>
      <div className="relative h-8 w-full overflow-hidden rounded-lg border-2 border-white/20 bg-black/60">
        <div className="absolute inset-y-0 bg-loot/80 shadow-[0_0_18px_#22e39a]" style={{ left: `${(jailZone(lock) - JAIL_ZONE) * 100}%`, width: `${JAIL_ZONE * 200}%` }} />
        <div ref={needle} className="absolute inset-y-0 w-1.5 -translate-x-1/2 bg-white shadow-[0_0_10px_#fff]" />
      </div>
      <div className="text-sm text-steel-300">
        Press <span className="kbd">E</span> or tap when the pick is in the green · guards release you in {left.toFixed(0)}s
      </div>
    </button>
  );
}

/** Streak timer and double-pay notice. */
function StreakMeter() {
  const self = useHud((s) => s.self);
  const offset = useHud((s) => s.serverOffset);
  const surge = useHud((s) => s.surge);
  if (!self) return null;
  const left = (self.streakUntil - (Date.now() + offset)) / (STREAK_SECONDS * 1000);
  const streak = self.streak > 0 && left > 0;
  if (!streak && !surge) return null;
  const pct = Math.round(Math.min(STREAK_MAX, self.streak * STREAK_STEP) * 100);
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[92px] z-20 flex flex-col items-center gap-2">
      {surge && <div className={`comic-banner !px-4 !py-1 font-comic text-xl uppercase ${surge === 'double' ? '!bg-[#ffb020]' : '!bg-[#3b4bd8]'}`}>{surge === 'double' ? 'Double pay!' : 'Blackout!'}</div>}
      {streak && (
        <div className="w-56 text-center">
          <div className="font-comic text-lg uppercase text-warn drop-shadow-[0_2px_0_#000]">
            Streak {self.streak} · next grab +{pct}%
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full border border-black bg-black/60">
            <div className="h-full bg-gradient-to-r from-danger to-warn" style={{ width: `${Math.max(0, Math.min(1, left)) * 100}%` }} />
          </div>
        </div>
      )}
    </div>
  );
}

function Vignettes() {
  const alarm = useHud((s) => s.alarm);
  const flash = useHud((s) => s.flash);
  const self = useHud((s) => s.self);
  const comic = useApp((s) => s.settings.comicStyle);
  const cine = useHud((s) => s.cine);
  const view = useApp((s) => s.settings.view);
  const [showFlash, setShowFlash] = useState(false);
  useEffect(() => {
    if (!flash) return;
    setShowFlash(true);
    const t = setTimeout(() => setShowFlash(false), 700);
    return () => clearTimeout(t);
  }, [flash]);
  const level = alarmLevel(alarm);
  return (
    <>
      {comic && <div className="halftone-vignette absolute inset-0 z-[5]" />}
      {level >= 2 && <div className="alarm-vignette absolute inset-0 z-10 animate-pulseRed" style={{ animationDuration: level === 3 ? '0.7s' : '1.3s' }} />}
      {showFlash && <div className="detect-vignette absolute inset-0 z-10 animate-pulseRed" />}
      {self?.status === 'detained' && view === '2d' && <div className="jail-bars pointer-events-none absolute inset-0 z-10" />}
      <div className={`letterbox top-0 ${cine ? 'letterbox-on' : ''}`} />
      <div className={`letterbox bottom-0 ${cine ? 'letterbox-on' : ''}`} />
    </>
  );
}

function PrepOverlay() {
  const phase = useHud((s) => s.phase);
  const remaining = useHud((s) => s.remaining);
  const rows = useHud((s) => s.rows);
  if (phase !== 'prep') return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[9%] z-20 flex flex-col items-center">
      {/* Comic-panel entrance for every hero in this heist */}
      <div className="mb-3 flex max-w-5xl flex-wrap justify-center gap-2 px-4">
        {rows.map((r, i) => (
          <div key={r.id} className="hero-panel animate-rise" style={{ backgroundColor: hex(CLASSES[r.classId].color), animationDelay: `${i * 120}ms` }}>
            <ClassPortrait classId={r.classId} size={rows.length > 4 ? 56 : 80} />
            <div className="mt-1 font-comic text-lg leading-none tracking-wide text-[#07060d]">{CLASSES[r.classId].name}</div>
            <div className="max-w-[7rem] truncate text-[11px] font-bold text-[#07060d]">{r.name}</div>
          </div>
        ))}
      </div>
      <div className="label">Heist begins in</div>
      <div key={Math.ceil(remaining)} className="animate-pop font-display text-7xl font-bold text-loot text-glow">
        {Math.max(1, Math.ceil(remaining))}
      </div>
    </div>
  );
}

function SpectatorOverlay() {
  const self = useHud((s) => s.self);
  if (self?.status !== 'extracted') return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-24 z-20 flex justify-center">
      <div className="panel-tight border-loot/40 px-5 py-3 text-center">
        <div className="font-display text-lg font-bold uppercase text-loot">You escaped with {formatMoney(self.secured)}</div>
        <div className="text-xs text-steel-300">Your loot is banked. Watch the rest of the heist unfold…</div>
      </div>
    </div>
  );
}

export function Scoreboard() {
  const open = useHud((s) => s.scoreboard);
  const rows = useHud((s) => s.rows);
  if (!open) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-black/50 p-4">
      <div className="panel w-full max-w-xl p-5">
        <h2 className="heading mb-4 text-lg">Crew standings</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="label !text-[10px]">
              <th className="pb-2 text-left">#</th>
              <th className="pb-2 text-left">Thief</th>
              <th className="pb-2 text-left">Status</th>
              <th className="pb-2 text-right">Bag</th>
              <th className="pb-2 text-right">Secured</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id} className={`border-t border-white/5 ${r.isYou ? 'bg-white/[0.04]' : ''}`}>
                <td className="py-2 font-mono text-steel-400">{i + 1}</td>
                <td className="py-2">
                  <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: hex(r.color) }} />
                  <span className="font-semibold text-white">{r.name}</span>
                  <span className="ml-2 text-[11px] uppercase text-steel-400">{r.classId}</span>
                </td>
                <td className="py-2 text-xs capitalize text-steel-300">{r.connected ? r.status : 'reconnecting'}</td>
                <td className="py-2 text-right text-steel-300">{r.carried} items</td>
                <td className="py-2 text-right font-mono font-bold text-loot">{formatMoney(r.secured)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-[11px] text-steel-500">Only loot carried out through an exit counts. Rivals' bag values stay secret.</p>
      </div>
    </div>
  );
}

function PauseMenu() {
  const paused = useHud((s) => s.paused);
  const set = useHud((s) => s.set);
  const settings = useApp((s) => s.settings);
  const update = useApp((s) => s.updateSettings);
  const leave = useApp((s) => s.leaveRoom);
  const [confirm, setConfirm] = useState(false);
  if (!paused) return null;
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="panel w-full max-w-sm animate-pop p-6">
        <h2 className="heading text-xl">Menu</h2>
        <p className="mt-1 text-xs text-steel-400">The heist keeps running while this menu is open.</p>
        <div className="mt-5 flex flex-col gap-4">
          <label className="flex items-center justify-between text-sm">
            <span>Sound</span>
            <input type="checkbox" checked={!settings.muted} onChange={(e) => update({ muted: !e.target.checked })} />
          </label>
          <label className="flex items-center justify-between gap-4 text-sm">
            <span>Volume</span>
            <input type="range" min={0} max={1} step={0.05} value={settings.volume} onChange={(e) => update({ volume: Number(e.target.value) })} />
          </label>
          <label className="flex items-center justify-between text-sm">
            <span>Screen shake</span>
            <input type="checkbox" checked={settings.screenShake} onChange={(e) => update({ screenShake: e.target.checked })} />
          </label>
          <label className="flex items-center justify-between text-sm">
            <span>Show controls guide</span>
            <input type="checkbox" checked={settings.showControls} onChange={(e) => update({ showControls: e.target.checked })} />
          </label>
        </div>
        <div className="mt-6 flex flex-col gap-2">
          <Button variant="primary" onClick={() => set({ paused: false })}>
            Resume
          </Button>
          {confirm ? (
            <Button variant="danger" onClick={() => leave()}>
              Confirm – abandon heist
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => setConfirm(true)}>
              Leave heist
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function TouchControls() {
  const pref = useApp((s) => s.settings.touchControls);
  const set = useHud((s) => s.set);
  const padRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const show = pref === 'on' || (pref === 'auto' && isTouchDevice());
  if (!show) return null;
  const handle = (e: React.PointerEvent) => {
    const el = padRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const max = r.width / 2;
    const d = Math.min(max, Math.hypot(dx, dy));
    const a = Math.atan2(dy, dx);
    const nx = (Math.cos(a) * d) / max;
    const ny = (Math.sin(a) * d) / max;
    setKnob({ x: nx * max * 0.6, y: ny * max * 0.6 });
    inputState.touchActive = d > 8;
    inputState.touchX = nx;
    inputState.touchY = ny;
  };
  const release = () => {
    inputState.touchActive = false;
    inputState.touchX = 0;
    inputState.touchY = 0;
    setKnob({ x: 0, y: 0 });
  };
  const btn = (label: string, action: (typeof inputState.queued)[number], cls = '') => (
    <button
      className={`flex h-16 w-16 items-center justify-center rounded-full border border-white/20 bg-black/50 font-display text-sm font-bold text-white backdrop-blur active:bg-loot/30 ${cls}`}
      onPointerDown={(e) => {
        e.preventDefault();
        inputState.queued.push(action);
      }}
    >
      {label}
    </button>
  );
  return (
    <>
      <div
        ref={padRef}
        className="absolute bottom-20 left-4 z-30 h-36 w-36 touch-none rounded-full border border-white/15 bg-black/30 backdrop-blur"
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          handle(e);
        }}
        onPointerMove={(e) => e.buttons && handle(e)}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <div className="absolute left-1/2 top-1/2 h-14 w-14 rounded-full bg-white/25" style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }} />
      </div>
      <div className="absolute bottom-20 right-4 z-30 grid touch-none grid-cols-2 gap-3">
        {btn('Q', 'ability')}
        {btn('⏪', 'rewind')}
        {btn('DASH', 'dash', '!bg-warn/30 !text-xs')}
        {btn('E', 'interact', '!bg-loot/30')}
        {btn('⟳', 'cycle')}
        {btn('GAD', 'gadget')}
      </div>
      <div className="absolute right-3 top-24 z-30 flex flex-col gap-2 md:hidden">
        <button className="rounded-lg bg-black/50 px-3 py-2 text-xs font-bold" onPointerDown={() => set({ scoreboard: !useHud.getState().scoreboard })}>
          Scores
        </button>
        <button className="rounded-lg bg-black/50 px-3 py-2 text-xs font-bold" onPointerDown={() => set({ paused: true })}>
          Menu
        </button>
      </div>
    </>
  );
}

export function Hud({ classId, color }: { classId: ClassId; color: number }) {
  // Clear the frame for the opening shot and the jail cell.
  const cine = useHud((s) => s.cine);
  return (
    <div className="pointer-events-none absolute inset-0 select-none">
      <Vignettes />
      <StreakMeter />
      <JailLockPanel />
      <TopBar />
      <div className={`transition-opacity duration-500 ${cine ? 'opacity-0' : ''}`}>
        <LeftPanel classId={classId} color={color} />
        <RightPanel />
        <BottomBar classId={classId} />
      </div>
      <Feed />
      <BannerView />
      <PrepOverlay />
      <SpectatorOverlay />
      <Scoreboard />
      <div className="pointer-events-auto">
        <PauseMenu />
        <TouchControls />
      </div>
    </div>
  );
}
