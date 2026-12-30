import type React from 'react';
import { useApp } from '../store/appStore';
import { Avatar } from '../components/Avatar';
import { Logo } from '../components/Logo';
import { Button, Spinner } from '../components/ui';
import { BANK_IDS, CLASS_IDS, CLASSES, formatMoney, hex } from '@heist/shared';

function ConnectionPill() {
  const connection = useApp((s) => s.connection);
  const online = useApp((s) => s.online);
  const color = connection === 'connected' ? 'bg-loot' : connection === 'offline' ? 'bg-danger' : 'bg-warn';
  return (
    <div className="hx flex items-center gap-2 whitespace-nowrap px-3 py-1 font-heist text-base font-bold sm:px-4 sm:text-lg uppercase italic text-white" style={{ '--cut': '9px' } as React.CSSProperties}>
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
    <div className="scene relative min-h-full w-full overflow-hidden bg-[position:12%_50%] lg:bg-center" style={{ backgroundImage: 'url(/art/scene-menu.webp)' }}>
      {/* Small screens: dim the crew so the buttons stay readable */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/55 to-black/80 lg:hidden" />
      <div className="rain pointer-events-none absolute inset-0" />

      <div className="relative flex min-h-full flex-col px-4 py-4 sm:px-8 lg:px-[2.2%]">
        <header className="flex items-start justify-between gap-3">
          <ConnectionPill />
          <button onClick={() => setProfileOpen(true)} className="hx flex items-center gap-3 py-1.5 pl-2 pr-4 text-left sm:pr-6 transition hover:brightness-125" style={{ '--cut': '14px' } as React.CSSProperties}>
            <Avatar avatar={profile.avatar} size={50} />
            <span className="font-heist uppercase leading-none">
              <span className="block whitespace-nowrap text-lg font-extrabold italic text-white sm:text-2xl">{profile.name}</span>
              <span className="mt-1 block whitespace-nowrap text-sm font-semibold sm:text-base text-steel-300">{stats ? `${stats.gamesPlayed} heists · ${stats.wins} wins` : 'Edit profile'}</span>
            </span>
          </button>
        </header>

        <main className="grid flex-1 items-center gap-6 py-4 lg:grid-cols-[29fr_31fr_34fr]">
          <div className="hidden lg:block" />
          <section className="menu-col mx-auto w-full max-w-md animate-rise">
            <Logo />
            <p className="mx-auto mt-3 max-w-sm text-center font-heist text-xl font-medium italic leading-snug text-white drop-shadow-[0_2px_3px_#000] lg:text-left">
              2–8 rival crews. Four heavily guarded banks, from marble halls to orbit. Steal the most, dodge security, sabotage your rivals — and <b className="text-loot">escape before you get caught.</b>
            </p>
            <div className="mt-4 flex flex-col gap-3">
              <Button variant="primary" size="lg" className="!py-3.5 !text-4xl" disabled={disabled} onClick={() => quickPlay()}>
                {busy ? <Spinner /> : '▶'} Play Now
              </Button>
              <Button variant="warn" size="lg" className="!text-3xl" disabled={disabled} onClick={() => go('solo')}>
                🤖 Play vs Computer
              </Button>
              <div className="grid grid-cols-2 gap-3">
                <Button className="!text-xl" disabled={disabled} onClick={() => go('create')}>
                  Create Room
                </Button>
                <Button className="!text-xl" disabled={disabled} onClick={() => go('join')}>
                  Join Room
                </Button>
              </div>
              <nav className="hx flex items-center justify-around py-1.5" style={{ '--cut': '10px' } as React.CSSProperties}>
                {(
                  [
                    ['howto', '📖', 'How to play'],
                    ['leaderboard', '🏆', 'Leaderboard'],
                    ['settings', '⚙️', 'Settings'],
                  ] as const
                ).map(([to, icon, label], i) => (
                  <button key={to} onClick={() => go(to)} className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap py-1 font-heist text-base font-bold uppercase italic text-white transition hover:text-loot ${i ? 'border-l border-loot/30' : ''}`}>
                    <span className="text-sm not-italic">{icon}</span>
                    {label}
                  </button>
                ))}
              </nav>
            </div>
            {connection !== 'connected' && (
              <p className="mt-3 flex items-center justify-center gap-2 text-sm text-warn">
                <Spinner /> Connecting to the heist server…
              </p>
            )}
          </section>

          <section className="hidden justify-self-end lg:block lg:w-full lg:max-w-[560px]">
            <div className="menu-col hx p-4" style={{ '--cut': '22px' } as React.CSSProperties}>
              <div className="mb-3 ml-2 w-fit bg-loot px-8 py-1 font-heist text-2xl font-extrabold uppercase italic leading-none text-[#06120d]" style={{ clipPath: 'polygon(14px 0,100% 0,calc(100% - 20px) 100%,0 100%)' }}>
                Meet the crew
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {CLASS_IDS.map((c, i) => (
                  <div key={c} title={CLASSES[c].tagline} className="group relative animate-rise overflow-hidden rounded-xl border-2 bg-black" style={{ animationDelay: `${i * 45}ms`, borderColor: `${hex(CLASSES[c].color)}99` }}>
                    <img src={`/art/hero-${c}.webp`} alt="" draggable={false} className="aspect-[1/0.86] w-full object-cover object-top transition duration-300 group-hover:scale-110" />
                    <div className="relative bg-black/90 py-0.5 text-center font-heist text-xl font-extrabold uppercase italic leading-tight text-white">{CLASSES[c].name}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-3 rounded-xl border border-loot/40 bg-black/40 py-1.5 text-center font-heist uppercase">
                {[
                  ['$12,000', 'Secret vault item'],
                  [String(BANK_IDS.length), 'Banks to rob'],
                  ['2–8', 'Players'],
                ].map(([v, k], i) => (
                  <div key={k} className={i ? 'border-l border-loot/25' : ''}>
                    <div className="text-3xl font-extrabold italic leading-none text-loot">{v}</div>
                    <div className="text-sm font-semibold text-white">{k}</div>
                  </div>
                ))}
              </div>
              {stats && stats.bestHeist > 0 && <div className="mt-2 text-center text-sm text-steel-300">Your best heist: <span className="font-bold text-loot">{formatMoney(stats.bestHeist)}</span></div>}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
