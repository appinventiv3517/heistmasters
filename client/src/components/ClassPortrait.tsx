import { CLASSES, hex, type ClassId } from '@heist/shared';

/** Heroes drawn from scratch rather than as a masked thief. */
const HERO_PORTRAITS: Partial<Record<ClassId, (c: string) => JSX.Element>> = {
  tock: (c) => (
    <>
      <path d="M14 62c2-11 9-16 18-16s16 5 18 16z" fill="#2d6f6a" />
      <path d="M50 24h6M53 20v8" stroke="#a8692c" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="32" cy="30" r="17" fill="#8a5522" />
      <circle cx="32" cy="30" r="15" fill={c} />
      <circle cx="32" cy="30" r="11.5" fill="#fff6df" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d="M32 20.5v2" stroke="#3a2418" strokeWidth="1.4" transform={`rotate(${i * 30} 32 30)`} />
      ))}
      <path d="M32 30l-5-5M32 30l6-3" stroke="#3a2418" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M27 35q5 3 10 0" stroke="#3a2418" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </>
  ),
  bramble: (c) => (
    <>
      <path d="M10 62c3-13 12-17 22-17s19 4 22 17z" fill="#2f6f3f" />
      <path d="M12 54q10-14 20-6 10-8 20 6-10-3-20 2-10-5-20-2z" fill="#4fa35f" />
      {Array.from({ length: 7 }, (_, i) => (
        <ellipse key={i} cx="32" cy="18.5" rx="8" ry="9" fill={i % 2 ? c : '#d94f8a'} transform={`rotate(${(i * 360) / 7} 32 30)`} />
      ))}
      <circle cx="32" cy="30" r="10" fill="#8f2456" />
      <path d="M25 28l5 2.4M39 28l-5 2.4" stroke="#fff3b0" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M29 35q3 2 6 0" stroke="#fff3b0" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </>
  ),
  paperwing: (c) => (
    <>
      <path d="M32 44L6 26l5 26z" fill="#f7efe2" />
      <path d="M32 44l26-18-5 26z" fill="#e0d3bf" />
      <path d="M32 40l-14 22h28z" fill="#c94f33" />
      <path d="M32 40l-14 22h14z" fill={c} />
      <path d="M32 10L17 28l15 18z" fill={c} />
      <path d="M32 10l15 18-15 18z" fill="#d9593b" />
      <path d="M32 46l-5-8h10z" fill="#ffd9a0" />
      <path d="M22 28l7 1-5 4zM42 28l-7 1 5 4z" fill="#2b2140" />
    </>
  ),
  orbit: (c) => (
    <>
      <path d="M12 62c2-12 10-16 20-16s18 4 20 16z" fill="#1b1c46" />
      <path d="M26 50h12l-6 9z" fill="#ffc27a" />
      <path d="M12 36a21 7 -18 0 1 40-13" stroke="#b97f45" strokeWidth="3" fill="none" />
      <circle cx="32" cy="30" r="14" fill={c} />
      <path d="M19.5 25q12 4 25-1M18.5 33q13 4 27 0" stroke="#b9c2ff" strokeWidth="2.5" fill="none" />
      <path d="M12 36a21 7 -18 0 0 40-13" stroke="#ffc27a" strokeWidth="3" fill="none" />
      <circle cx="27" cy="28.5" r="2.2" fill="#fff" />
      <circle cx="37" cy="28.5" r="2.2" fill="#fff" />
      <circle cx="51" cy="14" r="4" fill="#fff4d6" />
      <circle cx="52" cy="13" r="1" fill="#d8c79c" />
    </>
  ),
  foghorn: (c) => (
    <>
      <path d="M7 62c2-13 12-18 25-18s23 5 25 18z" fill="#5e6d5a" />
      <path d="M17 50q15 7 30 0v5q-15 7-30 0z" fill={c} />
      <circle cx="32" cy="29" r="17" fill="#b5673a" />
      <circle cx="31" cy="28" r="14.5" fill="#e09a63" />
      <circle cx="32" cy="30" r="9.5" fill="#7c4322" />
      <circle cx="32" cy="30" r="7.5" fill="#12343a" />
      <path d="M27 28q2-4 6-4" stroke="#a9fff2" strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="29.5" cy="31" r="1.4" fill="#fff" />
      <circle cx="35" cy="31" r="1.4" fill="#fff" />
      <path d="M49 30h6v-8" stroke="#24343a" strokeWidth="3.5" fill="none" />
    </>
  ),
};

/** Illustrated class emblem (SVG). */
export function ClassPortrait({ classId, size = 64 }: { classId: ClassId; size?: number }) {
  const c = hex(CLASSES[classId].color);
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-label={CLASSES[classId].name}>
      <defs>
        <radialGradient id={`bg-${classId}`} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor={c} stopOpacity="0.45" />
          <stop offset="100%" stopColor="#0b0f19" stopOpacity="1" />
        </radialGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#bg-${classId})`} stroke={c} strokeOpacity="0.6" strokeWidth="1.5" />
      {/* shoulders */}
      {HERO_PORTRAITS[classId]?.(c) ?? (
        <>
      <path d={classId === 'muscle' ? 'M6 62c2-14 12-20 26-20s24 6 26 20z' : 'M12 62c2-12 10-17 20-17s18 5 20 17z'} fill="#1a1f2c" />
      <path d={classId === 'muscle' ? 'M14 62c2-10 9-14 18-14s16 4 18 14z' : 'M18 62c2-8 7-11 14-11s12 3 14 11z'} fill={classId === 'ghost' ? '#2a2140' : '#232a3b'} />
      {classId === 'hacker' && (
        <>
          <path d="M18 34c0-11 6-18 14-18s14 7 14 18v6H18z" fill="#0d0f15" />
          <circle cx="32" cy="32" r="9" fill="#f1c27d" />
          <rect x="23" y="28" width="18" height="6" rx="3" fill={c} />
          <rect x="16" y="28" width="4" height="10" rx="2" fill="#0d0f15" />
          <rect x="44" y="28" width="4" height="10" rx="2" fill="#0d0f15" />
          <path d="M44 38q-2 6-8 6" stroke="#0d0f15" strokeWidth="2" fill="none" />
        </>
      )}
      {classId === 'ghost' && (
        <>
          <path d="M18 40c0-14 6-23 14-23s14 9 14 23z" fill="#1b1430" />
          <ellipse cx="32" cy="32" rx="9" ry="10" fill="#0d0a18" />
          <path d="M25 31l5 2M39 31l-5 2" stroke={c} strokeWidth="3" strokeLinecap="round" />
          <circle cx="28" cy="32" r="1.2" fill="#fff" />
          <circle cx="36" cy="32" r="1.2" fill="#fff" />
        </>
      )}
      {classId === 'muscle' && (
        <>
          <circle cx="32" cy="31" r="11" fill="#8d5524" />
          <path d="M21 28c0-8 5-12 11-12s11 4 11 12z" fill={c} />
          <rect x="21" y="27" width="22" height="3" fill="#0d0f15" />
          <rect x="24" y="32" width="16" height="5" rx="2.5" fill="#0d0f15" />
          <circle cx="28" cy="34.5" r="1.4" fill="#fff" />
          <circle cx="36" cy="34.5" r="1.4" fill="#fff" />
        </>
      )}
      {classId === 'scout' && (
        <>
          <circle cx="32" cy="32" r="9.5" fill="#e0ac69" />
          <path d="M21 29c0-8 5-12 11-12s11 4 11 12z" fill={c} />
          <path d="M20 29h28l-4 3H24z" fill={c} />
          <circle cx="27.5" cy="32" r="3.6" fill="#e8f6ff" stroke="#0d0f15" strokeWidth="1.5" />
          <circle cx="36.5" cy="32" r="3.6" fill="#e8f6ff" stroke="#0d0f15" strokeWidth="1.5" />
          <path d="M31 32h2" stroke="#0d0f15" strokeWidth="1.5" />
        </>
      )}
        </>
      )}
    </svg>
  );
}
