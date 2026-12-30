import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { audio } from '../services/audio';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'warn';

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  children,
  onClick,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg' }) {
  const sizes = { sm: 'px-3.5 py-1.5 text-sm', md: 'px-5 py-2 text-lg', lg: 'px-7 py-3 text-2xl' };
  return (
    <button
      {...rest}
      onClick={(e) => {
        audio.play('click');
        onClick?.(e);
      }}
      onMouseEnter={() => audio.play('hover', 60)}
      className={`inline-flex select-none items-center justify-center gap-2 btn btn-${variant} font-heist font-extrabold uppercase italic tracking-wide transition duration-150 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45 disabled:saturate-0 ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Modal({ open, onClose, title, children, width = 'max-w-lg' }: { open: boolean; onClose: () => void; title: string; children: ReactNode; width?: string }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div className={`hx w-full ${width} max-h-[92vh] animate-pop overflow-y-auto p-6`} onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="heading text-xl">{title}</h2>
          <button className="rounded-lg p-1.5 text-steel-400 hover:bg-white/5 hover:text-white" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Spinner({ className = '' }: { className?: string }) {
  return <span className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} />;
}

export function StatBar({ value, max = 5, color = '#22e39a' }: { value: number; max?: number; color?: string }) {
  return (
    <div className="flex gap-1">
      {Array.from({ length: max }, (_, i) => (
        <div key={i} className="h-[7px] flex-1 rounded-sm" style={{ background: i < value ? color : 'rgba(255,255,255,.16)' }} />
      ))}
    </div>
  );
}

export function PageShell({ title, onBack, children, right, wide = false }: { title: string; onBack: () => void; children: ReactNode; right?: ReactNode; wide?: boolean }) {
  return (
    <div className="scene min-h-full w-full bg-fixed" style={{ backgroundImage: 'linear-gradient(rgba(4,8,12,.25), rgba(4,8,12,.5)), url(/art/scene-solo.webp)' }}>
      <div className={`mx-auto flex w-full flex-col gap-4 px-4 py-5 sm:px-8 ${wide ? 'max-w-[1360px]' : 'max-w-6xl'}`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-end gap-4">
            <Button size="sm" onClick={onBack}>
              ← Back
            </Button>
            <div>
              <h1 className="heading text-4xl leading-none drop-shadow-[0_3px_0_#000] sm:text-5xl">{title}</h1>
              <div className="mt-1.5 h-[3px] w-full bg-gradient-to-r from-loot via-loot/70 to-transparent" />
            </div>
          </div>
          {right}
        </div>
        {children}
      </div>
    </div>
  );
}
