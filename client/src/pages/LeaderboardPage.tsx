import { useEffect, useState } from 'react';
import { formatMoney, type LeaderboardEntry } from '@heist/shared';
import { useApp } from '../store/appStore';
import { socket } from '../services/socket';
import { Avatar } from '../components/Avatar';
import { PageShell, Spinner } from '../components/ui';

export function LeaderboardPage() {
  const go = useApp((s) => s.go);
  const connection = useApp((s) => s.connection);
  const [rows, setRows] = useState<LeaderboardEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (connection !== 'connected') return;
    socket.emit('meta:leaderboard', (r) => {
      if (r.ok) setRows(r.data);
      else setError(r.error);
    });
  }, [connection]);

  return (
    <PageShell title="Most wanted" onBack={() => go('menu')}>
      <div className="panel overflow-x-auto p-4 sm:p-6">
        {error ? (
          <p className="text-danger">{error}</p>
        ) : !rows ? (
          <div className="flex items-center gap-2 text-steel-400">
            <Spinner /> Loading leaderboard…
          </div>
        ) : rows.length === 0 ? (
          <div className="py-10 text-center text-steel-400">No completed heists on this server yet. Be the first legend.</div>
        ) : (
          <table className="w-full min-w-[480px] text-sm">
            <thead>
              <tr className="label !text-[10px]">
                <th className="pb-3 text-left">Rank</th>
                <th className="pb-3 text-left">Thief</th>
                <th className="pb-3 text-right">Wins</th>
                <th className="pb-3 text-right">Heists</th>
                <th className="pb-3 text-right">Best heist</th>
                <th className="pb-3 text-right">Total secured</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.rank} className="border-t border-white/5">
                  <td className="py-3 font-display text-lg font-bold text-steel-400">{r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</td>
                  <td className="py-3">
                    <div className="flex items-center gap-3">
                      <Avatar avatar={r.avatar} size={34} />
                      <span className="font-semibold text-white">{r.name}</span>
                    </div>
                  </td>
                  <td className="py-3 text-right font-bold text-white">{r.wins}</td>
                  <td className="py-3 text-right text-steel-300">{r.gamesPlayed}</td>
                  <td className="py-3 text-right font-mono text-steel-200">{formatMoney(r.bestHeist)}</td>
                  <td className="py-3 text-right font-mono font-bold text-loot">{formatMoney(r.totalSecured)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </PageShell>
  );
}
