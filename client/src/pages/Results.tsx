import { useMemo } from 'react';
import { ACHIEVEMENTS, CLASSES, formatClock, formatMoney, hex, type PlayerResult } from '@heist/shared';
import { useApp } from '../store/appStore';
import { Avatar } from '../components/Avatar';
import { LevelBadge } from '../components/BotControls';
import { ClassPortrait } from '../components/ClassPortrait';
import { Button } from '../components/ui';

function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 60 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 2.5,
        dur: 3 + Math.random() * 3,
        color: ['#22e39a', '#ffd166', '#4cc9f0', '#ff4d6d', '#c77dff'][i % 5],
        size: 6 + Math.random() * 6,
        rot: Math.random() * 360,
      })),
    [],
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <style>{`@keyframes fall{from{transform:translateY(-10vh) rotate(0)}to{transform:translateY(110vh) rotate(720deg)}}`}</style>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="absolute top-0 block rounded-sm"
          style={{ left: `${p.left}%`, width: p.size, height: p.size * 0.5, background: p.color, animation: `fall ${p.dur}s linear ${p.delay}s infinite`, transform: `rotate(${p.rot}deg)` }}
        />
      ))}
    </div>
  );
}

function Row({ r, me }: { r: PlayerResult; me: boolean }) {
  return (
    <tr className={`border-t border-white/5 ${me ? 'bg-white/[0.04]' : ''}`}>
      <td className="py-3 pl-2 font-display text-lg font-bold text-steel-400">{r.rank}</td>
      <td className="py-3">
        <div className="flex items-center gap-3">
          <Avatar avatar={r.avatar} size={36} ring={hex(r.color)} />
          <div>
            <div className="font-semibold text-white">
              {r.name} {r.bot && <LevelBadge level={r.bot} />} {me && <span className="text-xs text-loot">(you)</span>} {r.left && <span className="text-xs text-steel-500">(left)</span>}
            </div>
            <div className="text-[11px] uppercase" style={{ color: hex(CLASSES[r.classId].color) }}>
              {CLASSES[r.classId].name}
              {r.extracted ? <span className="ml-2 normal-case text-steel-400">escaped {r.extractionZone} @ {formatClock(r.extractedAt ?? 0)}</span> : <span className="ml-2 normal-case text-danger">never escaped</span>}
            </div>
          </div>
        </div>
      </td>
      <td className="py-3 text-right font-mono font-bold text-loot">{formatMoney(r.secured)}</td>
      <td className="hidden py-3 text-right font-mono text-steel-300 sm:table-cell">{formatMoney(r.collected)}</td>
      <td className="hidden py-3 text-right font-mono text-danger/90 sm:table-cell">{formatMoney(r.lost)}</td>
      <td className="hidden py-3 text-center text-steel-300 md:table-cell">{r.extracted ? 1 : 0}</td>
      <td className="hidden py-3 text-center text-steel-300 md:table-cell">{r.timesCaught}</td>
      <td className="hidden py-3 text-center text-steel-300 lg:table-cell">{r.timesDetected}</td>
      <td className="py-3 pr-2">
        <div className="flex flex-wrap justify-end gap-1">
          {r.achievements.map((a) => (
            <span key={a} className="chip !text-[10px] text-warn" title={ACHIEVEMENTS[a].description}>
              {ACHIEVEMENTS[a].icon} {ACHIEVEMENTS[a].name}
            </span>
          ))}
        </div>
      </td>
    </tr>
  );
}

export function Results() {
  const results = useApp((s) => s.results ?? s.room?.lastResults ?? null);
  const room = useApp((s) => s.room);
  const app = useApp();
  if (!results) return null;
  const meId = room?.you ?? app.matchInit?.you;
  const winner = results.rankings.find((r) => r.id === results.winnerId) ?? null;
  const mine = results.rankings.find((r) => r.id === meId);
  const iWon = !!winner && winner.id === meId;
  const me = room?.players.find((p) => p.id === room.you);
  const votes = room?.players.filter((p) => p.rematchVote).length ?? 0;
  const people = room?.players.filter((p) => !p.bot).length ?? 0;
  const solo = people === 1 && !!room?.players.some((p) => p.bot);
  const isHost = !!room && !!me && room.hostId === me.id;

  return (
    <div className="bg-blueprint relative min-h-full w-full overflow-y-auto">
      {winner && <Confetti />}
      <div className="relative mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-8">
        <section className="panel relative overflow-hidden p-6 text-center sm:p-10">
          <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-loot/15 to-transparent" />
          <div className="label relative">Heist complete</div>
          {winner ? (
            <div className="relative mt-4 flex flex-col items-center">
              <div className="relative">
                <div className="absolute -inset-4 animate-pulse rounded-full bg-loot/20 blur-xl" />
                <Avatar avatar={winner.avatar} size={110} ring={hex(winner.color)} />
                <div className="absolute -right-2 -top-2 text-4xl">👑</div>
              </div>
              <div className="mt-4 font-display text-4xl font-bold uppercase text-white sm:text-5xl">{winner.name}</div>
              <div className="mt-1 flex items-center gap-2 text-sm text-steel-300">
                <ClassPortrait classId={winner.classId} size={22} /> Master thief
              </div>
              <div className="mt-3 font-display text-5xl font-bold text-loot text-glow">{formatMoney(winner.secured)}</div>
              <div className="text-sm text-steel-400">secured</div>
              {iWon && <div className="mt-3 chip border-loot/40 text-loot">🏆 That's you!</div>}
            </div>
          ) : (
            <div className="relative mt-4">
              <div className="font-display text-4xl font-bold uppercase text-danger">Nobody got away</div>
              <p className="mt-2 text-steel-300">No thief escaped with any loot. Security wins this round.</p>
            </div>
          )}
          {mine && !iWon && (
            <div className="relative mt-6 text-sm text-steel-300">
              You placed <span className="font-bold text-white">#{mine.rank}</span> with <span className="font-bold text-loot">{formatMoney(mine.secured)}</span> secured
              {mine.lost > 0 && (
                <>
                  {' '}
                  and <span className="text-danger">{formatMoney(mine.lost)}</span> lost
                </>
              )}
              .
            </div>
          )}
        </section>

        <section className="panel overflow-x-auto p-4 sm:p-6">
          <h2 className="heading mb-3 text-lg">Rankings</h2>
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="label !text-[10px]">
                <th className="pb-2 pl-2 text-left">#</th>
                <th className="pb-2 text-left">Thief</th>
                <th className="pb-2 text-right">Secured</th>
                <th className="hidden pb-2 text-right sm:table-cell">Collected</th>
                <th className="hidden pb-2 text-right sm:table-cell">Lost</th>
                <th className="hidden pb-2 text-center md:table-cell">Escapes</th>
                <th className="hidden pb-2 text-center md:table-cell">Caught</th>
                <th className="hidden pb-2 text-center lg:table-cell">Detected</th>
                <th className="pb-2 pr-2 text-right">Achievements</th>
              </tr>
            </thead>
            <tbody>
              {results.rankings.map((r) => (
                <Row key={r.id} r={r} me={r.id === meId} />
              ))}
            </tbody>
          </table>
        </section>

        <section className="panel flex flex-wrap items-center gap-3 p-4">
          <div className="mr-auto text-sm text-steel-300">
            {solo ? (
              'Practice heist: stats and leaderboard are not affected.'
            ) : room ? (
              <>
                Rematch votes: <span className="font-bold text-white">{votes}</span>/{people}
                {isHost ? ' · You start the next heist from the lobby.' : ' · The host starts the next heist.'}
              </>
            ) : (
              'This room has closed.'
            )}
          </div>
          {room && (
            <>
              <Button
                variant="primary"
                size="lg"
                onClick={() => {
                  if (solo) app.startHeist();
                  else app.voteRematch(true);
                  app.go('lobby');
                }}
              >
                Play again
              </Button>
              <Button size="lg" onClick={() => app.go('lobby')}>
                Return to lobby
              </Button>
            </>
          )}
          <Button variant="ghost" size="lg" onClick={() => (room ? app.leaveRoom() : app.go('menu'))}>
            Main menu
          </Button>
        </section>
      </div>
    </div>
  );
}
