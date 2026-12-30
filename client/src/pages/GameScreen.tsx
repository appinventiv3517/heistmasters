import { useEffect, useRef, useState } from 'react';
import { useApp } from '../store/appStore';
import { useHud } from '../store/hudStore';
import { BANKS } from '@heist/shared';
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
    let stop: (() => void) | null = null;
    let cancelled = false;
    useHud.getState().reset();
    const client = new GameClient(init);
    clientRef.current = client;
    // Each renderer is loaded only when needed, so the menus stay light.
    const flat = async () => {
      const { createPhaserGame } = await import('../game/PhaserGame');
      if (cancelled || !hostRef.current) return;
      const game = createPhaserGame(hostRef.current, client);
      stop = () => game.destroy(true);
    };
    const solid = async () => {
      const { Heist3D } = await import('../game3d/Heist3D');
      if (cancelled || !hostRef.current) return;
      const view = new Heist3D(hostRef.current, client);
      stop = () => view.destroy();
    };
    const start = async () => {
      if (useApp.getState().settings.view === '2d') return flat();
      try {
        await solid();
      } catch (e) {
        console.warn('3D view unavailable, using 2D', e);
        hostRef.current?.replaceChildren();
        await flat();
      }
    };
    void start().then(() => !cancelled && setReady(true));
    return () => {
      cancelled = true;
      client.dispose();
      clientRef.current = null;
      stop?.();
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
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(/art/bank-${init.bank}.webp)` }}>
          <div className="flex h-full items-end justify-center gap-3 bg-gradient-to-t from-black/90 via-black/20 to-black/40 pb-16 font-comic text-3xl uppercase text-white">
            <Spinner /> Breaking into {BANKS[init.bank].name}…
          </div>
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
