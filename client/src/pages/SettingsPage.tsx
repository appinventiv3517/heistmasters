import { useApp } from '../store/appStore';
import { audio } from '../services/audio';
import { Button, PageShell } from '../components/ui';
import { Segmented } from './CreateRoom';

export function SettingsPage() {
  const go = useApp((s) => s.go);
  const settings = useApp((s) => s.settings);
  const update = useApp((s) => s.updateSettings);
  const setProfileOpen = useApp((s) => s.setProfileOpen);
  return (
    <PageShell title="Settings" onBack={() => go('menu')}>
      <div className="grid gap-5 md:grid-cols-2">
        <section className="panel flex flex-col gap-5 p-6">
          <h2 className="heading text-lg">Audio</h2>
          <label className="flex items-center justify-between">
            <span>Sound effects</span>
            <input type="checkbox" className="h-5 w-5 accent-[#22e39a]" checked={!settings.muted} onChange={(e) => update({ muted: !e.target.checked })} />
          </label>
          <label className="flex flex-col gap-2">
            <span className="flex justify-between">
              <span>Volume</span>
              <span className="text-steel-400">{Math.round(settings.volume * 100)}%</span>
            </span>
            <input type="range" min={0} max={1} step={0.05} value={settings.volume} onChange={(e) => update({ volume: Number(e.target.value) })} />
          </label>
          <Button
            variant="secondary"
            onClick={() => {
              audio.unlock();
              audio.play('bigCollect');
            }}
          >
            Test sound
          </Button>
        </section>
        <section className="panel flex flex-col gap-5 p-6">
          <h2 className="heading text-lg">Graphics</h2>
          <div>
            <div className="mb-2">Game view</div>
            <Segmented
              value={settings.view}
              onChange={(v) => update({ view: v })}
              options={[
                { v: '3d', label: '3D', hint: 'Full scene with real lights' },
                { v: '2d', label: 'Classic 2D', hint: 'Top-down, lighter on devices' },
              ]}
            />
          </div>
          <div>
            <div className="mb-2">Resolution</div>
            <Segmented
              value={settings.graphics}
              onChange={(v) => update({ graphics: v })}
              options={[
                { v: 'auto', label: 'Auto', hint: 'Matches your screen' },
                { v: 'ultra', label: '4K Ultra', hint: 'Needs a strong GPU' },
                { v: 'performance', label: 'Fast', hint: 'For older devices' },
              ]}
            />
          </div>
          <label className="flex items-center justify-between gap-4">
            <span>
              HDR-style colour and lighting
              <span className="block text-xs text-steel-400">Richer contrast, glowing lights and wide colour on screens that support it.</span>
            </span>
            <input type="checkbox" className="h-5 w-5 shrink-0 accent-[#22e39a]" checked={settings.hdr} onChange={(e) => update({ hdr: e.target.checked })} />
          </label>
          <p className="text-xs text-steel-400">Graphics changes apply from the next heist.</p>
        </section>
        <section className="panel flex flex-col gap-5 p-6">
          <h2 className="heading text-lg">Gameplay</h2>
          <label className="flex items-center justify-between">
            <span>Screen shake</span>
            <input type="checkbox" className="h-5 w-5 accent-[#22e39a]" checked={settings.screenShake} onChange={(e) => update({ screenShake: e.target.checked })} />
          </label>
          <label className="flex items-center justify-between gap-4">
            <span>
              Comic-book style
              <span className="block text-xs text-steel-400">Ink outlines, halftone dots and burst words. Outlines change from the next heist.</span>
            </span>
            <input type="checkbox" className="h-5 w-5 shrink-0 accent-[#22e39a]" checked={settings.comicStyle} onChange={(e) => update({ comicStyle: e.target.checked })} />
          </label>
          <label className="flex items-center justify-between">
            <span>Show controls guide in HUD</span>
            <input type="checkbox" className="h-5 w-5 accent-[#22e39a]" checked={settings.showControls} onChange={(e) => update({ showControls: e.target.checked })} />
          </label>
          <div>
            <div className="mb-2">On-screen touch controls</div>
            <Segmented
              value={settings.touchControls}
              onChange={(v) => update({ touchControls: v })}
              options={[
                { v: 'auto', label: 'Auto' },
                { v: 'on', label: 'On' },
                { v: 'off', label: 'Off' },
              ]}
            />
          </div>
          <Button variant="secondary" onClick={() => setProfileOpen(true)}>
            Edit profile
          </Button>
        </section>
      </div>
    </PageShell>
  );
}
