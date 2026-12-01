import { useEffect, useState } from 'react';
import { AVATAR_COLORS, AVATAR_EMOJIS, USERNAME_MAX, sanitizeName } from '@heist/shared';
import { useApp } from '../store/appStore';
import { randomName } from '../services/profile';
import { Avatar } from './Avatar';
import { Button, Modal } from './ui';

export function ProfileModal() {
  const open = useApp((s) => s.profileOpen);
  const profile = useApp((s) => s.profile);
  const setOpen = useApp((s) => s.setProfileOpen);
  const update = useApp((s) => s.updateProfile);
  const stats = useApp((s) => s.stats);
  const [name, setName] = useState(profile.name);
  const [avatar, setAvatar] = useState(profile.avatar);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(profile.name);
      setAvatar(profile.avatar);
      setError(null);
    }
  }, [open, profile]);

  const save = async () => {
    const clean = sanitizeName(name);
    if (!clean) return setError('Use 2–16 letters, numbers, spaces, - _ or .');
    setSaving(true);
    const err = await update(clean, avatar);
    setSaving(false);
    if (err) setError(err);
    else setOpen(false);
  };

  return (
    <Modal open={open} onClose={() => profile.named && setOpen(false)} title={profile.named ? 'Your Profile' : 'Choose your alias'}>
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-4">
          <Avatar avatar={avatar} size={72} />
          <div className="flex-1">
            <label className="label mb-1.5 block" htmlFor="alias">
              Alias
            </label>
            <div className="flex gap-2">
              <input
                id="alias"
                className="input"
                value={name}
                maxLength={USERNAME_MAX}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
                onKeyDown={(e) => e.key === 'Enter' && save()}
                autoFocus
              />
              <Button variant="secondary" onClick={() => setName(randomName())} title="Random alias">
                🎲
              </Button>
            </div>
            {error && <p className="mt-1.5 text-sm text-danger">{error}</p>}
          </div>
        </div>
        <div>
          <div className="label mb-2">Mask</div>
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
            {AVATAR_EMOJIS.map((e, i) => (
              <button
                key={e}
                onClick={() => setAvatar({ ...avatar, emoji: i })}
                className={`flex aspect-square items-center justify-center rounded-xl border text-2xl transition ${avatar.emoji === i ? 'border-loot bg-loot/10' : 'border-white/10 bg-white/[0.03] hover:border-white/30'}`}
                aria-label={`Mask ${i + 1}`}
              >
                {e}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="label mb-2">Colour</div>
          <div className="flex flex-wrap gap-2">
            {AVATAR_COLORS.map((c, i) => (
              <button
                key={c}
                onClick={() => setAvatar({ ...avatar, color: i })}
                className={`h-9 w-9 rounded-full transition ${avatar.color === i ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-ink-900' : 'opacity-70 hover:opacity-100'}`}
                style={{ background: c }}
                aria-label={`Colour ${i + 1}`}
              />
            ))}
          </div>
        </div>
        {stats && profile.named && (
          <div className="grid grid-cols-4 gap-2 rounded-xl border border-white/5 bg-black/20 p-3 text-center">
            {[
              ['Heists', stats.gamesPlayed],
              ['Wins', stats.wins],
              ['Best', `$${stats.bestHeist.toLocaleString()}`],
              ['Total', `$${stats.totalSecured.toLocaleString()}`],
            ].map(([k, v]) => (
              <div key={k as string}>
                <div className="font-display text-lg font-bold text-white">{v}</div>
                <div className="label !text-[10px]">{k}</div>
              </div>
            ))}
          </div>
        )}
        <Button variant="primary" size="lg" onClick={save} disabled={saving}>
          {profile.named ? 'Save profile' : "Let's get to work"}
        </Button>
      </div>
    </Modal>
  );
}
