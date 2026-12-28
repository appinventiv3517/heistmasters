import { useEffect, useState } from 'react';
import { BANKS, CLASS_IDS, CLASSES, DIFFICULTY_LABEL, formatClock, hex, MIN_PLAYERS, type ClassId, type LobbyPlayer } from '@heist/shared';
import { clearRoomFromUrl, inviteUrl, useApp } from '../store/appStore';
import { audio } from '../services/audio';
import { BotRow, freeHero, LevelBadge } from '../components/BotControls';
import { Avatar } from '../components/Avatar';
import { BankPlan } from '../components/BankPicker';
import { ClassPortrait } from '../components/ClassPortrait';
import { Logo } from '../components/Logo';
import { Button, StatBar } from '../components/ui';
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
  return (
    <div
      className={`group relative flex items-center gap-3 rounded-xl border p-3 transition ${p.ready ? 'border-loot/40 bg-loot/[0.06]' : 'border-white/[0.07] bg-white/[0.02]'} ${!p.connected ? 'opacity-50' : ''}`}
      style={{ boxShadow: me ? `inset 3px 0 0 ${hex(p.color)}` : undefined }}
    >
      <Avatar avatar={p.avatar} size={44} ring={hex(p.color)} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate font-semibold text-white">{p.name}</span>
          {p.isHost && <span title="Host">👑</span>}
          {p.bot && <LevelBadge level={p.bot} />}
          {me && <span className="chip !py-0 text-[10px] text-loot">YOU</span>}
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-xs">
          <span style={{ color: hex(cls.color) }} className="font-display font-bold uppercase">
            {cls.name}
          </span>
          {!p.connected ? <span className="text-warn">reconnecting…</span> : p.inMatch ? <span className="text-sky-300">in heist</span> : null}
          {p.rematchVote && <span className="text-loot">rematch ✓</span>}
        </div>
      </div>
      <div className={`font-display text-xs font-bold uppercase ${p.ready ? 'text-loot' : 'text-steel-500'}`}>{p.ready ? 'Ready' : 'Not ready'}</div>
      {canKick && (
        <button onClick={onKick} className="ml-1 rounded-lg px-2 py-1 text-xs text-steel-400 opacity-60 transition hover:bg-danger/20 hover:text-danger group-hover:opacity-100" title={`Remove ${p.name}`}>
          ✕
        </button>
      )}
    </div>
  );
}

function ClassCard({ id, selected, onSelect, disabled, count }: { id: ClassId; selected: boolean; onSelect: () => void; disabled: boolean; count: number }) {
  const c = CLASSES[id];
  const col = hex(c.color);
  return (
    <button
      onClick={onSelect}
      disabled={disabled}
      className={`relative flex flex-col gap-3 rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed ${selected ? 'bg-white/[0.06]' : 'border-white/[0.07] bg-white/[0.02] hover:border-white/20'}`}
      style={selected ? { borderColor: col, boxShadow: `0 0 0 1px ${col}55, 0 10px 40px -12px ${col}88` } : undefined}
    >
      {count > 0 && <span className="chip absolute right-3 top-3 !text-[10px] text-steel-300">×{count}</span>}
      <div className="flex items-center gap-3">
        <ClassPortrait classId={id} size={84} />
        <div>
          <div className="font-display text-lg font-bold uppercase" style={{ color: col }}>
            {c.name}
          </div>
          <div className="text-xs text-steel-400">{c.tagline}</div>
        </div>
      </div>
      <p className="text-xs leading-relaxed text-steel-300">{c.description}</p>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[10px] uppercase tracking-wider text-steel-400">
        {(
          [
            ['Speed', c.stats.speed],
            ['Stealth', c.stats.stealth],
            ['Capacity', c.stats.capacity],
            ['Tech', c.stats.tech],
          ] as const
        ).map(([k, v]) => (
          <div key={k}>
            <div className="mb-1">{k}</div>
            <StatBar value={v} color={col} />
          </div>
        ))}
      </div>
      <div className="rounded-xl bg-black/25 p-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-white">
            <span className="kbd mr-1.5">Q</span>
            {c.ability.name}
          </span>
          <span className="text-[10px] text-steel-400">{c.ability.cooldown}s cooldown</span>
        </div>
        <div className="mt-1 text-[11px] text-steel-400">{c.ability.description}</div>
      </div>
    </button>
  );
}

export function Lobby() {
  const room = useApp((s) => s.room);
  const results = useApp((s) => s.room?.lastResults ?? null);
  const app = useApp();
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

  return (
    <div className="bg-blueprint min-h-full w-full overflow-y-auto">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-5 sm:px-8 sm:py-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Logo compact />
          <div className="flex items-center gap-2">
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
        </header>

        {/* Room code bar */}
        <section className="panel flex flex-wrap items-center gap-4 p-4 sm:p-5">
          <div>
            <div className="label">{room.settings.isPublic ? 'Public room' : 'Private room'} code</div>
            <button onClick={() => copy(room.code, () => flash('code'))} className="group mt-1 flex items-center gap-3" title="Copy room code">
              <span className="font-mono text-3xl font-bold tracking-[0.35em] text-white sm:text-4xl">{room.code}</span>
              <span className="chip text-steel-300 group-hover:text-white">{copied === 'code' ? '✓ Copied' : 'Copy'}</span>
            </button>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div className="hidden max-w-xs truncate rounded-lg bg-black/30 px-3 py-2 font-mono text-xs text-steel-400 md:block">{link}</div>
            <Button variant="secondary" onClick={() => copy(link, () => flash('link'))}>
              {copied === 'link' ? '✓ Link copied' : 'Copy invite link'}
            </Button>
            <Button variant="secondary" onClick={share}>
              Invite friends
            </Button>
          </div>
        </section>

        {playingWithoutMe && (
          <div className="panel border-sky-400/30 p-4 text-center text-sky-100">
            A heist is in progress. You weren't ready when it started — you'll be able to join the next round from this lobby.
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
          {/* Players */}
          <section className="panel flex flex-col gap-3 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <h2 className="heading text-lg">Crew</h2>
              <span className="text-sm text-steel-400">
                {room.players.length}/{room.settings.maxPlayers} · {readyCount} ready
              </span>
            </div>
            <div className="flex flex-col gap-2">
              {room.players.map((p) => p.bot && isHost && room.status === 'lobby' ? (
                <BotRow key={p.id} bot={{ classId: p.classId, level: p.bot }} name={p.name} onChange={(patch) => app.updateBot(p.id, patch)} onRemove={() => app.kick(p.id)} />
              ) : (
                <PlayerCard key={p.id} p={p} me={p.id === self?.id} canKick={isHost && p.id !== self?.id && room.status === 'lobby'} onKick={() => app.kick(p.id)} />
              ))}
              {isHost && room.status === 'lobby' && room.players.length < room.settings.maxPlayers && (
                <button
                  onClick={() => app.addBot({ classId: freeHero(room.players.map((p) => p.classId)), level: room.players.filter((p) => p.bot).at(-1)?.bot ?? 'medium' })}
                  className="rounded-xl border border-dashed border-loot/40 p-3 text-sm font-semibold text-loot transition hover:border-loot hover:bg-loot/5"
                >
                  🤖 Add computer player
                </button>
              )}
              {Array.from({ length: Math.max(0, room.settings.maxPlayers - room.players.length) }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 rounded-xl border border-dashed border-white/[0.07] p-3 text-sm text-steel-500">
                  <div className="h-11 w-11 rounded-full border border-dashed border-white/10" />
                  Waiting for a hero…
                </div>
              ))}
            </div>
            <div className="mt-2 border-t border-white/5 pt-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="label">Heist settings</h3>
                {!isHost && <span className="text-[11px] text-steel-500">Host controls these</span>}
              </div>
              {isHost && room.status === 'lobby' ? (
                <SettingsEditor settings={room.settings} onChange={(p) => app.changeSettings(p)} />
              ) : (
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="col-span-2 rounded-lg bg-black/20 p-2">
                    <div className="label !text-[10px]">Target bank</div>
                    <div className="mb-2 font-semibold text-white">{BANKS[room.settings.bank].name}</div>
                    <BankPlan bank={room.settings.bank} className="block w-full" />
                    <p className="mt-2 text-xs text-steel-300">{BANKS[room.settings.bank].description}</p>
                  </div>
                  <div className="rounded-lg bg-black/20 p-2">
                    <div className="label !text-[10px]">Duration</div>
                    {formatClock(room.settings.duration)}
                  </div>
                  <div className="rounded-lg bg-black/20 p-2">
                    <div className="label !text-[10px]">Security</div>
                    {DIFFICULTY_LABEL[room.settings.difficulty]}
                  </div>
                  <div className="rounded-lg bg-black/20 p-2">
                    <div className="label !text-[10px]">Max players</div>
                    {room.settings.maxPlayers}
                  </div>
                  <div className="rounded-lg bg-black/20 p-2">
                    <div className="label !text-[10px]">Visibility</div>
                    {room.settings.isPublic ? 'Public' : 'Private'}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Class select */}
          <section className="flex flex-col gap-4">
            <div className="panel p-4 sm:p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="heading text-lg">Choose your hero</h2>
                <span className="text-xs text-steel-400">Heroes can be shared</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {CLASS_IDS.map((id) => (
                  <ClassCard
                    key={id}
                    id={id}
                    selected={self?.classId === id}
                    disabled={!self || lockClass || room.status === 'playing'}
                    count={room.players.filter((p) => p.classId === id).length}
                    onSelect={() => app.setClass(id)}
                  />
                ))}
              </div>
            </div>

            <div className="panel sticky bottom-3 flex flex-wrap items-center gap-3 p-4">
              <div className="mr-auto text-sm text-steel-300">
                {room.status === 'countdown'
                  ? 'Heist starting…'
                  : isHost
                    ? readyCount + (self?.ready ? 0 : 1) >= MIN_PLAYERS
                      ? 'Your crew is ready. Start whenever you like.'
                      : `Waiting for at least ${MIN_PLAYERS} ready players (you count once you press Start).`
                    : self?.ready
                      ? 'Waiting for the host to start the heist…'
                      : 'Pick a hero and ready up.'}
              </div>
              <Button variant={self?.ready ? 'secondary' : 'warn'} size="lg" disabled={!self || room.status === 'playing'} onClick={() => app.setReady(!self?.ready)}>
                {self?.ready ? '✓ Ready' : 'Ready up'}
              </Button>
              {isHost && (
                <Button variant="primary" size="lg" disabled={!canStart} onClick={() => app.startHeist()}>
                  Start heist
                </Button>
              )}
            </div>
          </section>
        </div>
      </div>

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
