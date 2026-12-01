import { useApp } from '../store/appStore';

const TONE = {
  info: 'border-sky-400/30 text-sky-100',
  success: 'border-loot/40 text-emerald-100',
  warn: 'border-warn/40 text-amber-100',
  error: 'border-danger/50 text-rose-100',
};

export function Toasts() {
  const toasts = useApp((s) => s.toasts);
  const dismiss = useApp((s) => s.dismissToast);
  return (
    <div className="pointer-events-none fixed left-1/2 top-4 z-[60] flex w-[min(92vw,440px)] -translate-x-1/2 flex-col gap-2">
      {toasts.map((t) => (
        <button key={t.id} onClick={() => dismiss(t.id)} className={`panel-tight pointer-events-auto animate-rise px-4 py-3 text-left text-sm font-medium ${TONE[t.tone]}`}>
          {t.text}
        </button>
      ))}
    </div>
  );
}
