import { useEffect, useRef, useState } from 'react';
import type Phaser from 'phaser';
import { useApp } from '../store/appStore';
import { useHud } from '../store/hudStore';
import { GameClient } from '../game/net/GameClient';
import { Hud } from '../components/hud/Hud';
import { useUiScale } from '../services/uiScale';
import { Spinner } from '../components/ui';

export function GameScreen() {
  const init = useApp((s) => s.matchInit);
  const connection = useApp((s) => s.connection);
  const hostRef = useRef<HTMLDivElement>(null);
  const clientRef = useRef<GameClient | null>(null);
  const [ready, setReady] = useState(false);
  const uiScale = useUiScale();

  // Create a fresh client + Phaser instance per match. Re-sync (same match) re-uses them.
  useEffect(() => {
    if (!init || !hostRef.current) return;
    if (clientRef.current && clientRef.current.init.matchId === init.matchId) {
      clientRef.current.applyInit(init);
      return;
    }
    let game: Phaser.Game | null = null;
    let cancelled = false;
    useHud.getState().reset();
    const client = new GameClient(init);
    clientRef.current = client;
    // Phaser is loaded lazily so the menus stay light.
    import('../game/PhaserGame').then(({ createPhaserGame }) => {
      if (cancelled || !hostRef.current) return;
      game = createPhaserGame(hostRef.current, client);
      setReady(true);
    });
    return () => {
      cancelled = true;
      client.dispose();
      clientRef.current = null;
      game?.destroy(true);
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [init?.matchId]);

  useEffect(() => {
    if (init && clientRef.current && clientRef.current.init.matchId === init.matchId && clientRef.current.init !== init) clientRef.current.applyInit(init);
  }, [init]);

  if (!init) return null;
  const me = init.players.find((p) => p.id === init.you)!;
  return (
    <div className="relative h-full w-full overflow-hidden bg-ink-950">
      <div ref={hostRef} className="absolute inset-0" />
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center gap-3 text-steel-300">
          <Spinner /> Loading the facility…
        </div>
      )}
      {ready && (
        <div className="absolute inset-0" style={{ zoom: uiScale }}>
          <Hud classId={me.classId} color={me.color} />
        </div>
      )}
      {connection !== 'connected' && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/70 backdrop-blur-sm">
          <Spinner className="h-8 w-8 text-warn" />
          <div className="font-display text-xl font-bold uppercase text-warn">Connection lost</div>
          <div className="text-sm text-steel-300">Reconnecting… your character stays in the heist for 45 seconds.</div>
        </div>
      )}
    </div>
  );
}
