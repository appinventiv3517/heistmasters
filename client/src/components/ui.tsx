import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { audio } from '../services/audio';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'warn';

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-gradient-to-b from-[#3dfbb0] to-[#16c482] text-ink-950 shadow-[0_8px_30px_-8px_rgba(34,227,154,.7)] hover:brightness-110 border border-[#7dffcf]/50',
  secondary: 'bg-ink-700/80 text-white border border-white/10 hover:bg-ink-600 hover:border-white/20',
  ghost: 'bg-transparent text-steel-300 border border-transparent hover:text-white hover:bg-white/5',
  danger: 'bg-gradient-to-b from-[#ff5c77] to-[#d61f43] text-white border border-[#ff8ea2]/40 hover:brightness-110',
  warn: 'bg-gradient-to-b from-[#ffc44d] to-[#f59e0b] text-ink-950 border border-[#ffe08a]/50 hover:brightness-110',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  children,
  onClick,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg' }) {
  const sizes = { sm: 'px-3 py-1.5 text-xs', md: 'px-5 py-2.5 text-sm', lg: 'px-7 py-3.5 text-base' };
  return (
    <button
      {...rest}
      onClick={(e) => {
        audio.play('click');
        onClick?.(e);
      }}
      onMouseEnter={() => audio.play('hover', 60)}
      className={`inline-flex select-none items-center justify-center gap-2 rounded-xl font-display font-bold uppercase tracking-wider transition duration-150 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-40 disabled:saturate-0 ${VARIANTS[variant]} ${sizes[size]} ${className}`}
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
      <div className={`panel w-full ${width} animate-pop p-6`} onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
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
        <div key={i} className="h-1.5 flex-1 rounded-full" style={{ background: i < value ? color : 'rgba(255,255,255,.08)' }} />
      ))}
    </div>
  );
}

export function PageShell({ title, onBack, children, right }: { title: string; onBack: () => void; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="bg-blueprint min-h-full w-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-8 sm:py-10">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={onBack}>
              ← Back
            </Button>
            <h1 className="heading text-2xl sm:text-3xl">{title}</h1>
          </div>
          {right}
        </div>
        {children}
      </div>
    </div>
  );
}
