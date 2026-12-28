import { useEffect } from 'react';
import { connectSocket, useApp } from './store/appStore';
import { MainMenu } from './pages/MainMenu';
import { CreateRoom } from './pages/CreateRoom';
import { SoloSetup } from './pages/SoloSetup';
import { JoinRoom } from './pages/JoinRoom';
import { Lobby } from './pages/Lobby';
import { GameScreen } from './pages/GameScreen';
import { Results } from './pages/Results';
import { HowToPlay } from './pages/HowToPlay';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { SettingsPage } from './pages/SettingsPage';
import { useUiScale } from './services/uiScale';
import { Toasts } from './components/Toasts';
import { ProfileModal } from './components/ProfileModal';
import { Button, Modal } from './components/ui';

export default function App() {
  const uiScale = useUiScale();
  const screen = useApp((s) => s.screen);
  const room = useApp((s) => s.room);
  const matchInit = useApp((s) => s.matchInit);
  const replaced = useApp((s) => s.replaced);
  const connection = useApp((s) => s.connection);
  const profile = useApp((s) => s.profile);
  const pendingJoin = useApp((s) => s.pendingJoin);

  useEffect(() => {
    connectSocket();
    if (!useApp.getState().profile.named) useApp.getState().setProfileOpen(true);
  }, []);

  // Invitation links: join automatically once connected and named.
  useEffect(() => {
    if (!pendingJoin || connection !== 'connected' || !profile.named || room) return;
    const code = pendingJoin;
    useApp.getState().joinRoom(code).then((err) => {
      if (err) {
        useApp.getState().toast(err, 'error');
        useApp.setState({ screen: 'join' });
      }
    });
  }, [pendingJoin, connection, profile.named, room]);

  let page;
  switch (screen) {
    case 'create':
      page = <CreateRoom />;
      break;
    case 'solo':
      page = <SoloSetup />;
      break;
    case 'join':
      page = <JoinRoom />;
      break;
    case 'lobby':
      page = room ? <Lobby /> : <MainMenu />;
      break;
    case 'game':
      page = matchInit ? <GameScreen /> : room ? <Lobby /> : <MainMenu />;
      break;
    case 'results':
      page = <Results />;
      break;
    case 'howto':
      page = <HowToPlay />;
      break;
    case 'leaderboard':
      page = <LeaderboardPage />;
      break;
    case 'settings':
      page = <SettingsPage />;
      break;
    default:
      page = <MainMenu />;
  }

  return (
    <div className="h-full w-full">
      {/* The game canvas handles its own size; its HUD is scaled inside GameScreen. */}
      {screen === 'game' && matchInit ? page : <div className="h-full w-full" style={{ zoom: uiScale }}>{page}</div>}
      {screen !== 'game' && connection === 'reconnecting' && (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full border border-warn/40 bg-ink-900/90 px-4 py-2 text-sm text-warn backdrop-blur">Connection lost – reconnecting…</div>
      )}
      <Toasts />
      <ProfileModal />
      <Modal open={replaced} onClose={() => undefined} title="Opened in another tab">
        <p className="text-steel-300">This session is now active in another browser tab. You can keep playing there, or start a fresh session here as a separate player.</p>
        <Button variant="primary" className="mt-5 w-full" onClick={() => useApp.getState().takeOverSession()}>
          Start a new session in this tab
        </Button>
      </Modal>
    </div>
  );
}
