import type React from 'react';
import { useEffect, useState } from 'react';
import { BANKS, CLASS_IDS, CLASSES, DIFFICULTY_LABEL, formatClock, hex, MIN_PLAYERS, type ClassId, type LobbyPlayer } from '@heist/shared';
import { clearRoomFromUrl, inviteUrl, useApp } from '../store/appStore';
import { audio } from '../services/audio';
import { BotRow, freeHero, LevelBadge } from '../components/BotControls';
import { Avatar } from '../components/Avatar';
import { BankArt } from '../components/BankPicker';
import { ClassPortrait } from '../components/ClassPortrait';
import { Logo } from '../components/Logo';
import { Button, Modal, StatBar } from '../components/ui';
import { SettingsEditor } from './CreateRoom';

function useServerCountdown(endsAt: number | null, serverNow: number) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!endsAt) return;
    const offset = serverNow - Date.now();
    let last = -1;
    const id = setInterval(() => {
      const l = Math.max(0, (endsAt - (Date.now() + offset)) / 1000);
      setLeft(l);
      const s = Math.ceil(l);
      if (s !== last && s > 0) audio.play('beep');
      last = s;
    }, 100);
    return () => clearInterval(id);
  }, [endsAt, serverNow]);
  return left;
}

function copy(text: string, done: () => void) {
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
  else fallbackCopy(text, done);
}
function fallbackCopy(text: string, done: () => void) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    done();
  } finally {
    ta.remove();
  }
}

function PlayerCard({ p, me, canKick, onKick }: { p: LobbyPlayer; me: boolean; canKick: boolean; onKick: () => void }) {
  const cls = CLASSES[p.classId];
  const col = hex(p.color);
  return (
    <div className={`relative flex items-center gap-3 rounded-xl border bg-black/40 py-2 pl-3 pr-3 transition ${p.ready ? 'border-loot/60' : 'border-white/20'} ${p.connected ? '' : 'opacity-50'}`} style={{ boxShadow: me ? `inset 5px 0 0 ${col}` : undefined }}>
      <Avatar avatar={p.avatar} size={46} ring={col} />
      <div className="min-w-0 flex-1 font-heist leading-none">
        <div className="flex items-center gap-2">
          <span className="truncate text-xl font-bold text-white">{p.name}</span>
          {p.isHost && <span title="Host">👑</span>}
          {p.isHost && <span className="rounded border border-loot px-1.5 text-sm font-bold text-loot">HOST</span>}
          {p.bot && <LevelBadge level={p.bot} />}
          {me && !p.isHost && <span className="rounded border border-loot px-1.5 text-sm font-bold text-loot">YOU</span>}
        </div>
        <div className="mt-1 flex items-center gap-2 text-base font-bold uppercase">
          <span style={{ color: hex(cls.color) }}>{cls.name}</span>
          {!p.connected ? <span className="text-warn">reconnecting…</span> : p.inMatch ? <span className="text-sky-300">in heist</span> : null}
          {p.rematchVote && <span className="text-loot">rematch ✓</span>}
        </div>
      </div>
      <div className={`font-heist text-base font-bold uppercase ${p.ready ? 'text-loot' : 'text-steel-300'}`}>{p.ready ? '✓ Ready' : 'Not ready'}</div>
      {canKick && (
        <button onClick={onKick} className="rounded px-1.5 text-steel-300 transition hover:bg-danger/25 hover:text-danger" title={`Remove ${p.name}`}>
          ✕
        </button>
      )}
    </div>
  );
}

function HeroCard({ id, selected, onSelect, disabled, count }: { id: ClassId; selected: boolean; onSelect: () => void; disabled: boolean; count: number }) {
  const c = CLASSES[id];
  const col = hex(c.color);
  return (
    <button
      onClick={onSelect}
      disabled={disabled}
      aria-pressed={selected}
      className="group relative flex min-h-[212px] flex-col overflow-hidden rounded-2xl border-2 border-white/20 bg-[#080f14] text-left transition enabled:hover:border-white/50 disabled:cursor-not-allowed"
      style={selected ? { borderColor: col, boxShadow: `0 0 26px -3px ${col}, inset 0 0 30px -14px ${col}` } : undefined}
    >
      <img src={`/art/hero-${id}.webp`} alt="" draggable={false} className="absolute inset-y-0 left-0 h-full w-[40%] border-r-2 object-cover transition duration-300 group-hover:brightness-110" style={{ borderColor: `${col}99` }} />
      <div className="ml-[42%] pr-3 pt-2.5">
        <div className="flex items-start justify-between">
          <div className="font-heist text-3xl font-extrabold uppercase italic leading-none" style={{ color: col }}>
            {c.name}
          </div>
          {selected ? (
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-lg font-black text-black" style={{ background: col }}>
              ✓
            </span>
          ) : count > 0 ? (
            <span className="chip !text-[11px] text-steel-100">×{count}</span>
          ) : null}
        </div>
        <div className="mb-1 mt-0.5 text-sm text-white">{c.tagline}</div>
        {(
          [
            ['Speed', c.stats.speed],
            ['Stealth', c.stats.stealth],
            ['Capacity', c.stats.capacity],
            ['Tech', c.stats.tech],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="flex items-center gap-2 last:mb-2">
            <span className="w-[68px] font-heist text-base font-bold uppercase leading-[1.15] text-steel-100">{k}</span>
            <div className="flex-1">
              <StatBar value={v} color={col} />
            </div>
          </div>
        ))}
      </div>
      <div className="relative mb-2 ml-[26%] mr-2 mt-auto rounded-xl border border-white/30 bg-[#0a1118]/95 p-2">
        <div className="flex items-center gap-2 font-heist text-lg font-bold uppercase leading-none text-white">
          <span className="kbd !min-w-[1.5rem] !py-0">Q</span>
          <span className="flex-1">{c.ability.name}</span>
          <span className="normal-case">{c.ability.cooldown}s</span>
        </div>
        <div className="mt-1 text-xs leading-snug text-steel-100">{c.ability.description}</div>
      </div>
    </button>
  );
}

function hostHint(status: string, ready: number, meReady: boolean) {
  if (status === 'countdown') return 'Heist starting…';
  return ready + (meReady ? 0 : 1) >= MIN_PLAYERS ? 'Your crew is ready. Start whenever you like.' : `You need at least ${MIN_PLAYERS} players. Invite someone or add a computer player.`;
}

export function Lobby() {
  const room = useApp((s) => s.room);
  const results = useApp((s) => s.room?.lastResults ?? null);
  const app = useApp();
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  const countdown = useServerCountdown(room?.status === 'countdown' ? room.countdownEndsAt : null, room?.serverNow ?? Date.now());

  if (!room) return null;
  const self = room.players.find((p) => p.id === room.you) ?? null;
  const isHost = !!self && room.hostId === self.id;
  const readyCount = room.players.filter((p) => p.ready && p.connected).length;
  const canStart = isHost && room.status === 'lobby' && readyCount + (self?.ready ? 0 : 1) >= MIN_PLAYERS;
  const link = inviteUrl(room.code);
  const playingWithoutMe = room.status === 'playing' && !self?.inMatch;
  const lockClass = room.status === 'countdown' && !!self?.ready;

  const flash = (k: 'code' | 'link') => {
    setCopied(k);
    setTimeout(() => setCopied(null), 1500);
  };

  const share = () => {
    if (navigator.share) navigator.share({ title: 'Join my Heist Masters crew', text: `Room code ${room.code}`, url: link }).catch(() => undefined);
    else copy(link, () => flash('link'));
  };

  const inLobby = room.status === 'lobby';
  const bank = BANKS[room.settings.bank];
  return (
    <div className="scene min-h-full w-full bg-fixed" style={{ backgroundImage: 'url(/art/scene-lobby.webp)' }}>
      <div className="mx-auto flex min-h-full max-w-[1400px] flex-col gap-4 px-4 pb-36 pt-4 sm:px-8 lg:px-[4%] lg:pb-4">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Logo compact />
          <section className="hx flex flex-1 flex-wrap items-center gap-x-5 gap-y-2 px-5 py-2.5 lg:max-w-[900px]" style={{ '--c': '#5b6b80' } as React.CSSProperties}>
            <div>
              <div className="font-heist text-base font-semibold uppercase leading-none tracking-wider text-steel-100">{room.settings.isPublic ? 'Public room' : 'Room'} code</div>
              <button onClick={() => copy(room.code, () => flash('code'))} className="group flex items-center gap-3" title="Copy room code">
                <span className="font-heist text-4xl font-bold leading-none tracking-[0.2em] text-white">{room.code}</span>
                <span className="rounded-lg border border-white/50 px-2.5 py-0.5 font-heist text-lg font-bold uppercase text-white group-hover:border-loot group-hover:text-loot">{copied === 'code' ? '✓ Copied' : 'Copy'}</span>
              </button>
            </div>
            <div className="hidden min-w-0 flex-1 border-l border-white/30 pl-5 md:block">
              <div className="font-heist text-base font-semibold uppercase leading-none tracking-wider text-steel-100">Invite link</div>
              <button onClick={() => copy(link, () => flash('link'))} title="Copy invite link" className="mt-1.5 block w-full truncate rounded-lg border border-white/50 px-3 py-1 text-left text-sm text-white hover:border-loot">
                {copied === 'link' ? '✓ Link copied' : `🔗 ${link.replace(/^https?:\/\//, '')}`}
              </button>
            </div>
            <Button className="!text-loot" onClick={share}>
              ➤ Invite crew
            </Button>
          </section>
        </header>

        {playingWithoutMe && <div className="hx p-3 text-center text-white">A heist is in progress. You weren't ready when it started, so you'll join the next round from this lobby.</div>}

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <section className="hx hx-amber flex flex-col p-4 lg:h-[clamp(440px,60vh,640px)]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="heading text-3xl leading-none">Crew</h2>
              <span className="font-heist text-lg font-bold uppercase text-white">
                {readyCount}/{room.players.length} ready
              </span>
            </div>
            <div className="scrollbar-thin flex flex-1 flex-col gap-2 overflow-y-auto pr-1">
              {room.players.map((p) =>
                p.bot && isHost && inLobby ? (
                  <BotRow key={p.id} bot={{ classId: p.classId, level: p.bot }} name={p.name} onChange={(patch) => app.updateBot(p.id, patch)} onRemove={() => app.kick(p.id)} />
                ) : (
                  <PlayerCard key={p.id} p={p} me={p.id === self?.id} canKick={isHost && p.id !== self?.id && inLobby} onKick={() => app.kick(p.id)} />
                ),
              )}
              {isHost && inLobby && room.players.length < room.settings.maxPlayers && (
                <button
                  onClick={() => app.addBot({ classId: freeHero(room.players.map((p) => p.classId)), level: room.players.filter((p) => p.bot).at(-1)?.bot ?? 'medium' })}
                  className="shrink-0 rounded-xl border-2 border-dashed border-loot/80 bg-loot/10 py-2 font-heist text-xl font-extrabold uppercase italic text-loot transition hover:bg-loot/20"
                >
                  🤖 Add computer player
                </button>
              )}
              {Array.from({ length: Math.max(0, room.settings.maxPlayers - room.players.length) }).map((_, i) => (
                <div key={i} className="flex shrink-0 items-center gap-4 rounded-xl border border-dashed border-white/30 px-3 py-1.5 font-heist text-lg font-medium uppercase tracking-wide text-steel-100">
                  <span className="h-8 w-8 rounded-full border border-dashed border-white/40" />
                  Waiting for a crew member…
                </div>
              ))}
            </div>
          </section>

          <section className="hx hx-amber flex flex-col p-4 lg:h-[clamp(440px,60vh,640px)]">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="heading text-3xl leading-none">Choose your hero</h2>
              <span className="font-heist text-lg font-medium uppercase italic tracking-wider text-steel-100">Heroes can be shared</span>
            </div>
            <div className="scrollbar-thin grid flex-1 auto-rows-max gap-3 overflow-y-auto p-1 pr-2 sm:grid-cols-2">
              {CLASS_IDS.map((id) => (
                <HeroCard key={id} id={id} selected={self?.classId === id} disabled={!self || lockClass || room.status === 'playing'} count={room.players.filter((p) => p.classId === id).length} onSelect={() => app.setClass(id)} />
              ))}
            </div>
          </section>
        </div>

        <div className="mt-auto grid items-end gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">
          {/* The plan for tonight, laid out on the desk */}
          <section className="hx flex flex-wrap items-center gap-4 p-3 lg:max-w-[760px]">
            <div className="w-40 shrink-0">
              <BankArt bank={room.settings.bank} />
            </div>
            <div className="min-w-[200px] flex-1 font-heist uppercase">
              <div className="text-base font-semibold leading-none tracking-wider text-steel-300">Tonight's target</div>
              <div className="text-2xl font-extrabold italic leading-tight" style={{ color: hex(bank.theme.accent) }}>
                {bank.name}
              </div>
              <div className="text-lg font-semibold leading-tight text-white">
                {formatClock(room.settings.duration)} · {DIFFICULTY_LABEL[room.settings.difficulty]} security · max {room.settings.maxPlayers} · {room.settings.isPublic ? 'Public' : 'Private'}
              </div>
              <div className="mt-1 text-sm normal-case text-steel-300">{isHost ? hostHint(room.status, readyCount, !!self?.ready) : self?.ready ? 'Waiting for the host to start the heist…' : 'Pick a hero and ready up. The host controls these settings.'}</div>
            </div>
            <div className="flex flex-col gap-2">
              {isHost && inLobby && <Button onClick={() => setEditing(true)}>⚙ Change plan</Button>}
              <div className="flex gap-1">
                {results && (
                  <Button size="sm" variant="ghost" onClick={() => app.go('results')}>
                    Last results
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    app.leaveRoom();
                    clearRoomFromUrl();
                  }}
                >
                  Leave room
                </Button>
              </div>
            </div>
          </section>

          <div className="fixed inset-x-4 bottom-3 z-10 flex flex-col gap-2 lg:static">
            {isHost && canStart && (
              <Button variant="primary" size="lg" className="!py-2.5 !text-3xl lg:!px-10 lg:!py-4 lg:!text-5xl" onClick={() => app.startHeist()}>
                ▶ Start heist
              </Button>
            )}
            <Button
              variant={isHost && canStart ? 'secondary' : self?.ready ? 'warn' : 'primary'}
              size="lg"
              className={isHost && canStart ? '!text-xl' : '!py-3 !text-3xl lg:!px-12 lg:!py-5 lg:!text-5xl'}
              disabled={!self || room.status === 'playing'}
              onClick={() => app.setReady(!self?.ready)}
            >
              {self?.ready ? '✓ Ready – tap to undo' : '✔ Ready up'}
            </Button>
          </div>
        </div>
      </div>

      <Modal open={editing && isHost && inLobby} onClose={() => setEditing(false)} title="Change the plan" width="max-w-2xl">
        <SettingsEditor settings={room.settings} onChange={(p) => app.changeSettings(p)} />
      </Modal>

      {room.status === 'countdown' && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-black/70 backdrop-blur-sm">
          <div className="label text-sm">{BANKS[room.settings.bank].name} · heist begins in</div>
          <div key={Math.ceil(countdown)} className="animate-pop font-display text-[9rem] font-bold leading-none text-loot text-glow">
            {Math.max(1, Math.ceil(countdown))}
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {room.players
              .filter((p) => p.ready)
              .map((p) => (
                <div key={p.id} className="panel-tight flex items-center gap-2 px-3 py-2">
                  <ClassPortrait classId={p.classId} size={28} />
                  <span className="text-sm font-semibold text-white">{p.name}</span>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
