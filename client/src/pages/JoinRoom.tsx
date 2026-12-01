import { useEffect, useState } from 'react';
import { normalizeRoomCode } from '@heist/shared';
import { useApp } from '../store/appStore';
import { Button, PageShell, Spinner } from '../components/ui';

function extractCode(raw: string): string {
  try {
    const u = new URL(raw);
    const c = u.searchParams.get('room');
    if (c) return normalizeRoomCode(c);
  } catch {
    /* not a URL */
  }
  return normalizeRoomCode(raw);
}

export function JoinRoom() {
  const go = useApp((s) => s.go);
  const join = useApp((s) => s.joinRoom);
  const busy = useApp((s) => s.busy);
  const pending = useApp((s) => s.pendingJoin);
  const [code, setCode] = useState(pending ?? '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (pending) setCode(pending);
  }, [pending]);

  const submit = async () => {
    if (code.length !== 6) return setError('Room codes are 6 characters.');
    const err = await join(code);
    if (err) setError(err);
  };

  return (
    <PageShell title="Join a crew" onBack={() => go('menu')}>
      <div className="panel mx-auto w-full max-w-xl p-6 sm:p-8">
        <label className="label mb-3 block" htmlFor="code">
          Room code or invite link
        </label>
        <input
          id="code"
          className="input text-center font-mono text-3xl font-bold uppercase tracking-[0.5em] sm:text-4xl"
          placeholder="ABC123"
          value={code}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            setCode(extractCode(e.target.value));
            setError(null);
          }}
          onPaste={(e) => {
            e.preventDefault();
            setCode(extractCode(e.clipboardData.getData('text')));
            setError(null);
          }}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
        <div className="mt-3 min-h-[1.5rem] text-sm">{error ? <span className="text-danger">{error}</span> : <span className="text-steel-400">Ask the host for their code, or paste the invite link.</span>}</div>
        <Button variant="primary" size="lg" className="mt-4 w-full" disabled={busy || code.length !== 6} onClick={submit}>
          {busy && <Spinner />} Join room
        </Button>
      </div>
    </PageShell>
  );
}
