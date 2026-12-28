import { useApp } from '../store/appStore';
import { Avatar } from '../components/Avatar';
import { Logo } from '../components/Logo';
import { Button, Spinner } from '../components/ui';
import { ClassPortrait } from '../components/ClassPortrait';
import { BANK_IDS, CLASS_IDS, CLASSES, formatMoney } from '@heist/shared';

function ConnectionPill() {
  const connection = useApp((s) => s.connection);
  const online = useApp((s) => s.online);
  const color = connection === 'connected' ? 'bg-loot' : connection === 'offline' ? 'bg-danger' : 'bg-warn';
  return (
    <div className="chip text-steel-300">
      <span className={`h-2 w-2 rounded-full ${color} ${connection === 'connected' ? 'animate-pulse' : ''}`} />
      {connection === 'connected' ? (online !== null ? `${online} thie${online === 1 ? 'f' : 'ves'} online` : 'Connected') : connection === 'offline' ? 'Offline' : 'Connecting…'}
    </div>
  );
}

export function MainMenu() {
  const { profile, stats, busy, connection } = useApp();
  const go = useApp((s) => s.go);
  const quickPlay = useApp((s) => s.quickPlay);
  const setProfileOpen = useApp((s) => s.setProfileOpen);
  const disabled = connection !== 'connected' || busy;

  return (
    <div className="bg-blueprint relative min-h-full w-full overflow-hidden">
      {/* decorative laser grid */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-60">
        <div className="absolute -right-24 top-24 h-[2px] w-[60vw] rotate-[-18deg] bg-gradient-to-r from-transparent via-danger to-transparent shadow-[0_0_18px_#ff3b5c]" />
        <div className="absolute -right-24 top-64 h-[2px] w-[50vw] rotate-[-18deg] bg-gradient-to-r from-transparent via-danger/70 to-transparent shadow-[0_0_14px_#ff3b5c]" />
        <div className="absolute bottom-0 right-0 h-[60vh] w-[60vh] rounded-full bg-loot/10 blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-full max-w-6xl flex-col px-4 py-6 sm:px-8 sm:py-8">
        <header className="flex items-center justify-between gap-3">
          <ConnectionPill />
          <button onClick={() => setProfileOpen(true)} className="panel-tight flex items-center gap-3 py-1.5 pl-1.5 pr-4 transition hover:border-white/20">
            <Avatar avatar={profile.avatar} size={36} />
            <div className="text-left leading-tight">
              <div className="text-sm font-semibold text-white">{profile.name}</div>
              <div className="text-[11px] text-steel-400">{stats ? `${stats.gamesPlayed} heists · ${stats.wins} wins` : 'Edit profile'}</div>
            </div>
          </button>
        </header>

        <main className="mt-10 grid flex-1 items-center gap-10 lg:mt-8 lg:grid-cols-[1.1fr_1fr]">
          <section className="animate-rise">
            <Logo />
            <p className="mt-6 max-w-md text-base leading-relaxed text-steel-300 sm:text-lg">
              2–8 rival crews. Four heavily guarded banks, from marble halls to orbit. Steal the most, dodge security, sabotage your rivals — and <span className="text-loot">escape before you get caught</span>.
            </p>
            <div className="mt-8 flex max-w-sm flex-col gap-3">
              <Button variant="primary" size="lg" disabled={disabled} onClick={() => quickPlay()}>
                {busy ? <Spinner /> : '▶'} Play Now
              </Button>
              <Button variant="warn" size="lg" disabled={disabled} onClick={() => go('solo')}>
                🤖 Play vs Computer
              </Button>
              <div className="grid grid-cols-2 gap-3">
                <Button disabled={disabled} onClick={() => go('create')}>
                  Create Room
                </Button>
                <Button disabled={disabled} onClick={() => go('join')}>
                  Join Room
                </Button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Button variant="ghost" size="sm" onClick={() => go('howto')}>
                  How to play
                </Button>
                <Button variant="ghost" size="sm" onClick={() => go('leaderboard')}>
                  Leaderboard
                </Button>
                <Button variant="ghost" size="sm" onClick={() => go('settings')}>
                  Settings
                </Button>
              </div>
            </div>
            {connection !== 'connected' && (
              <p className="mt-4 flex items-center gap-2 text-sm text-warn">
                <Spinner /> Connecting to the heist server…
              </p>
            )}
          </section>

          <section className="hidden lg:block">
            <div className="panel relative overflow-hidden p-5">
              <div className="label mb-3">Choose your hero</div>
              <div className="grid grid-cols-3 gap-2.5">
                {CLASS_IDS.map((c, i) => (
                  <div key={c} className="animate-rise flex flex-col items-center rounded-xl border border-white/5 bg-black/20 p-2.5 text-center" style={{ animationDelay: `${i * 50}ms` }}>
                    <ClassPortrait classId={c} size={64} />
                    <div className="mt-2 font-display text-sm font-bold uppercase text-white">{CLASSES[c].name}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                {[
                  ['$12,000', 'Secret vault item'],
                  [String(BANK_IDS.length), 'Banks to rob'],
                  ['2–8', 'Players'],
                ].map(([v, k]) => (
                  <div key={k} className="rounded-xl bg-white/[0.03] p-3">
                    <div className="font-display text-lg font-bold text-loot">{v}</div>
                    <div className="text-[11px] text-steel-400">{k}</div>
                  </div>
                ))}
              </div>
              {stats && stats.bestHeist > 0 && <div className="mt-4 text-center text-sm text-steel-300">Your best heist: <span className="font-bold text-loot">{formatMoney(stats.bestHeist)}</span></div>}
            </div>
          </section>
        </main>

        <footer className="mt-8 flex items-center justify-between text-xs text-steel-500">
          <span>All loot values are fictional.</span>
          <span>v1.0 · server-authoritative multiplayer</span>
        </footer>
      </div>
    </div>
  );
}
