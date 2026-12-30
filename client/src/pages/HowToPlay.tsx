import { BANK_IDS, BANKS, CLASS_IDS, CLASSES, formatMoney, GADGET_TYPES, GADGETS, hex, LOOT, LOOT_TYPES, RARITY_COLOR } from '@heist/shared';
import { useApp } from '../store/appStore';
import { BankArt } from '../components/BankPicker';
import { ClassPortrait } from '../components/ClassPortrait';
import { PageShell } from '../components/ui';

const CONTROLS: [string[], string][] = [
  [['W', 'A', 'S', 'D'], 'Move (arrow keys also work)'],
  [['E'], 'Interact – steal loot, hack/force doors, open crates, escape'],
  [['Q'], 'Hero power'],
  [['Shift'], 'Dash – run into a loaded rival to knock loot out of their bag'],
  [['F'], 'Rewind – jump back to where you stood 3 seconds ago'],
  [['Space'], 'Use selected gadget'],
  [['R', '1-3'], 'Cycle / select gadget'],
  [['Tab'], 'Hold for full standings'],
  [['Esc'], 'Menu & settings'],
];

export function HowToPlay() {
  const go = useApp((s) => s.go);
  return (
    <PageShell title="How to pull it off" onBack={() => go('menu')}>
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="panel p-5 lg:col-span-2">
          <h2 className="heading mb-3 text-lg">The job</h2>
          <ol className="space-y-2 text-steel-300">
            <li>
              <b className="text-white">1. Steal.</b> Approach loot and press <span className="kbd">E</span>. Bigger scores take longer to grab and weigh more – your bag has a limited capacity.
            </li>
            <li>
              <b className="text-white">2. Stay hidden.</b> Cameras sweep visible cones, guards patrol with flashlights and lasers pulse in the gallery. Getting spotted raises the facility-wide alarm.
            </li>
            <li>
              <b className="text-white">3. Escape.</b> Loot is <span className="text-warn">not yours</span> until you extract. Stand in a green exit zone and hold out for 3 seconds. You can't come back in.
            </li>
            <li>
              <b className="text-white">4. Win.</b> Highest <span className="text-loot">secured</span> value wins. Ties go to the bigger total haul, then the faster escape.
            </li>
          </ol>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-black/20 p-3 text-sm text-steel-300">
              <div className="label mb-1">Caught by a guard</div>
              You drop half of your carried loot, are detained for a few seconds, then released at the main entrance.
            </div>
            <div className="rounded-xl bg-black/20 p-3 text-sm text-steel-300">
              <div className="label mb-1">Match flow</div>
              10s preparation → heist → <span className="text-danger">security escalation</span> at halftime (doors relock, new lasers, reinforcements) → <span className="text-danger">final escape</span> in the last 45s.
            </div>
          </div>
        </section>
        <section className="panel p-5">
          <h2 className="heading mb-3 text-lg">Controls</h2>
          <div className="space-y-2.5 text-sm">
            {CONTROLS.map(([keys, d]) => (
              <div key={d} className="flex items-start gap-3">
                <div className="flex min-w-[96px] flex-wrap gap-1">
                  {keys.map((k) => (
                    <span key={k} className="kbd">
                      {k}
                    </span>
                  ))}
                </div>
                <span className="text-steel-300">{d}</span>
              </div>
            ))}
            <p className="pt-2 text-xs text-steel-500">On touch devices an on-screen joystick and buttons appear automatically.</p>
          </div>
        </section>
        <section className="panel p-5 lg:col-span-2">
          <h2 className="heading mb-3 text-lg">Loot</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="label !text-[10px]">
                  <th className="pb-2 text-left">Item</th>
                  <th className="pb-2 text-right">Value</th>
                  <th className="pb-2 text-right">Grab time</th>
                  <th className="pb-2 text-right">Weight</th>
                  <th className="pb-2 text-right">Rarity</th>
                </tr>
              </thead>
              <tbody>
                {LOOT_TYPES.map((t) => {
                  const l = LOOT[t];
                  return (
                    <tr key={t} className="border-t border-white/5">
                      <td className="py-2 font-semibold" style={{ color: hex(l.color) }}>
                        <span className="flex items-center gap-2.5">
                          <img src={`/art/loot-${t}.webp`} alt="" className="h-10 w-10 object-contain" />
                          {l.name}
                        </span>
                      </td>
                      <td className="py-2 text-right font-mono text-white">{formatMoney(l.value)}</td>
                      <td className="py-2 text-right text-steel-300">{l.collectSeconds}s</td>
                      <td className="py-2 text-right text-steel-300">{l.weight}</td>
                      <td className="py-2 text-right text-xs font-bold uppercase" style={{ color: RARITY_COLOR[l.rarity] }}>
                        {l.rarity}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-steel-500">Secret vault items sit behind the vault door. Artifacts are guarded by timed lasers in the gallery. All values are fictional.</p>
        </section>
        <section className="panel p-5">
          <h2 className="heading mb-3 text-lg">Gadgets</h2>
          <div className="space-y-3 text-sm">
            {GADGET_TYPES.map((g) => (
              <div key={g} className="flex gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-black/30 text-lg">{GADGETS[g].icon}</div>
                <div>
                  <div className="font-semibold text-white">{GADGETS[g].name}</div>
                  <div className="text-xs text-steel-400">{GADGETS[g].description}</div>
                </div>
              </div>
            ))}
            <p className="text-xs text-steel-500">Carry up to 3. Restock from blue crates around the map (35s respawn).</p>
          </div>
        </section>
        <section className="panel p-5 lg:col-span-3">
          <h2 className="heading mb-3 text-lg">Heroes</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CLASS_IDS.map((c) => (
              <div key={c} className="rounded-xl bg-black/20 p-4">
                <div className="flex items-center gap-3">
                  <ClassPortrait classId={c} size={72} />
                  <div className="font-display text-lg font-bold uppercase" style={{ color: hex(CLASSES[c].color) }}>
                    {CLASSES[c].name}
                  </div>
                </div>
                <ul className="mt-3 space-y-1 text-xs text-steel-300">
                  {CLASSES[c].perks.map((p) => (
                    <li key={p}>• {p}</li>
                  ))}
                  <li className="pt-1 text-white">
                    <span className="kbd mr-1">Q</span> {CLASSES[c].ability.name}: <span className="text-steel-400">{CLASSES[c].ability.description}</span>
                  </li>
                </ul>
              </div>
            ))}
          </div>
        </section>
        <section className="panel p-5 lg:col-span-3">
          <h2 className="heading mb-3 text-lg">Security</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ['guard', 'Night guard', 'Patrols with a flashlight. Stay out of the beam: a glimpse makes them suspicious, a good look starts a chase.'],
              ['police', 'Police officer', 'Reinforcements. They arrive when the alarm reaches lockdown and again when security escalates at half time.'],
            ].map(([art, title, text]) => (
              <div key={art} className="flex items-center gap-4 rounded-xl bg-black/20 p-3">
                <img src={`/art/${art}.webp`} alt="" className="h-28 w-28 shrink-0 rounded-xl object-cover" />
                <div>
                  <div className="font-display text-base font-bold uppercase text-white">{title}</div>
                  <p className="mt-1 text-xs text-steel-300">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="panel p-5 lg:col-span-3">
          <h2 className="heading mb-3 text-lg">Banks</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {BANK_IDS.map((id) => (
              <div key={id} className="rounded-xl bg-black/20 p-4">
                <BankArt bank={id} />
                <div className="mt-3 font-display text-base font-bold uppercase" style={{ color: hex(BANKS[id].theme.accent) }}>
                  {BANKS[id].name}
                </div>
                <p className="mt-1 text-xs text-steel-300">{BANKS[id].description}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-steel-400">The host picks the bank. Play Now rooms pick one at random. Playing alone? Choose Play vs Computer on the menu, or add computer players in any lobby.</p>
        </section>
      </div>
    </PageShell>
  );
}
